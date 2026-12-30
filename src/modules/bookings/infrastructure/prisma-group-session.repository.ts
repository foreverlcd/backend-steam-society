import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import { SlotTakenError } from '../application/ports/booking.repository.js';
import {
  GroupSessionClosedError,
  GroupSessionFullError,
  type CreateGroupSessionData,
  type GroupSessionRepositoryPort,
} from '../application/ports/group-session.repository.js';
import type { Booking } from '../domain/booking.js';
import type { GroupAttendee, GroupSession } from '../domain/group-session.js';
import {
  assertCanBook,
  bookingInclude,
  isExclusionViolation,
  lockAsMentee,
  lockAsMentor,
  toBooking,
} from './prisma-booking.repository.js';

const groupInclude = {
  offering: { select: { title: true, description: true } },
  mentor: {
    select: {
      status: true,
      headline: true,
      user: { select: { id: true, firstName: true, lastName: true } },
    },
  },
  _count: { select: { bookings: { where: { status: 'confirmed' } } } },
} satisfies Prisma.SessionInclude;

type GroupRecord = Prisma.SessionGetPayload<{ include: typeof groupInclude }>;

@Injectable()
export class PrismaGroupSessionRepository implements GroupSessionRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateGroupSessionData): Promise<GroupSession> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockAsMentor(tx, data.mentorId);
        const overlap = await tx.session.findFirst({
          where: {
            mentorId: data.mentorId,
            status: { not: 'cancelled' },
            startsAt: { lt: data.endsAt },
            endsAt: { gt: data.startsAt },
          },
          select: { id: true },
        });
        if (overlap) throw new SlotTakenError();

        const offering = await tx.offering.create({
          data: {
            mentorId: data.mentorId,
            title: data.title,
            description: data.description,
            type: 'group',
            durationMinutes: data.durationMinutes,
            capacity: data.capacity,
            isFree: true,
            priceMinor: 0,
            currency: 'PEN',
          },
        });
        const record = await tx.session.create({
          data: {
            offeringId: offering.id,
            mentorId: data.mentorId,
            startsAt: data.startsAt,
            endsAt: data.endsAt,
            capacity: data.capacity,
          },
          include: groupInclude,
        });
        return toGroupSession(record);
      });
    } catch (error) {
      if (isExclusionViolation(error)) throw new SlotTakenError();
      throw error;
    }
  }

  async findById(id: string): Promise<GroupSession | null> {
    const record = await this.prisma.session.findFirst({
      where: { id, offering: { type: 'group' } },
      include: groupInclude,
    });
    return record ? toGroupSession(record) : null;
  }

  async listUpcoming(
    now: Date,
    limit: number,
    mentorId?: string,
  ): Promise<GroupSession[]> {
    const records = await this.prisma.session.findMany({
      where: {
        status: 'open',
        // Her own list keeps it while the room is still open.
        endsAt: { gt: mentorId ? new Date(now.getTime() - 30 * 60_000) : now },
        offering: { type: 'group', active: true },
        mentor: { status: 'approved', user: { status: 'active' } },
        ...(mentorId ? { mentorId } : {}),
      },
      include: groupInclude,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    return records.map(toGroupSession);
  }

  async attendees(sessionId: string): Promise<GroupAttendee[]> {
    const records = await this.prisma.booking.findMany({
      where: { sessionId, status: 'confirmed' },
      select: {
        id: true,
        mentee: {
          select: {
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { requestedAt: 'asc' },
    });
    return records.map(({ id, mentee: { user } }) => ({
      bookingId: id,
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
    }));
  }

  async join(sessionId: string, menteeId: string, now: Date): Promise<Booking> {
    const found = await this.prisma.session.findFirst({
      where: { id: sessionId, offering: { type: 'group' } },
      select: { mentorId: true },
    });
    if (!found) throw new GroupSessionClosedError();

    return this.prisma.$transaction(async (tx) => {
      // Seats are counted under the mentor's lock, which cancelling also takes.
      await lockAsMentee(tx, menteeId);
      await lockAsMentor(tx, found.mentorId);

      const session = await tx.session.findUniqueOrThrow({
        where: { id: sessionId },
        include: groupInclude,
      });
      if (
        session.status !== 'open' ||
        session.endsAt <= now ||
        session.mentor.status !== 'approved'
      ) {
        throw new GroupSessionClosedError();
      }
      // Removed by the mentor or the team: the door stays closed.
      const removed = await tx.booking.findFirst({
        where: {
          sessionId,
          menteeId,
          cancelledBy: { in: ['mentor', 'admin'] },
        },
        select: { id: true },
      });
      if (removed) throw new GroupSessionClosedError();

      await assertCanBook(tx, {
        menteeId,
        mentorId: session.mentorId,
        offeringId: session.offeringId,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
      });
      if (session._count.bookings >= session.capacity) {
        throw new GroupSessionFullError();
      }

      const booking = await tx.booking.create({
        data: {
          sessionId,
          menteeId,
          status: 'confirmed',
          requestedAt: now,
          respondedAt: now,
          confirmedAt: now,
          expiresAt: session.endsAt,
          paymentRequired: false,
          priceMinor: 0,
          currency: 'PEN',
        },
        include: bookingInclude,
      });
      return toBooking(booking);
    });
  }

  async cancel(
    sessionId: string,
    now: Date,
    reason: string | null,
  ): Promise<Booking[]> {
    const { mentorId } = await this.prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
      select: { mentorId: true },
    });
    return this.prisma.$transaction(async (tx) => {
      await lockAsMentor(tx, mentorId);
      const closed = await tx.session.updateMany({
        where: { id: sessionId, status: 'open' },
        data: { status: 'cancelled' },
      });
      if (closed.count !== 1) throw new GroupSessionClosedError();

      const seats = await tx.booking.findMany({
        where: { sessionId, status: 'confirmed' },
        select: { id: true },
      });
      const ids = seats.map(({ id }) => id);
      await tx.booking.updateMany({
        where: { id: { in: ids }, status: 'confirmed' },
        data: {
          status: 'cancelled',
          cancelledAt: now,
          cancelledBy: 'mentor',
          cancelReason: reason,
        },
      });
      // Read back: a seat its owner cancelled meanwhile is not ours to report.
      const records = await tx.booking.findMany({
        where: { id: { in: ids }, cancelledBy: 'mentor' },
        include: bookingInclude,
      });
      return records.map(toBooking);
    });
  }
}

function toGroupSession(record: GroupRecord): GroupSession {
  return {
    id: record.id,
    title: record.offering.title,
    description: record.offering.description,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    capacity: record.capacity,
    taken: record._count.bookings,
    status: record.status,
    mentor: {
      id: record.mentor.user.id,
      firstName: record.mentor.user.firstName,
      lastName: record.mentor.user.lastName,
      headline: record.mentor.headline,
    },
  };
}
