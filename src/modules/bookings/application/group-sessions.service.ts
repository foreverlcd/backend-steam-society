import { Inject, Injectable, Logger } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../shared/clock/clock.js';
import type { AuthUser } from '../../auth/auth.types.js';
import {
  MENTOR_SETTINGS_PORT,
  type MentorSettingsPort,
} from '../../scheduling/application/ports/mentor-settings.port.js';
import type { Booking } from '../domain/booking.js';
import type { GroupAttendee, GroupSession } from '../domain/group-session.js';
import {
  bookingMenteeOverlap,
  bookingSlotTaken,
  groupSessionClosed,
  groupSessionFull,
  groupSessionInvalidStart,
  groupSessionNotFound,
  groupSessionsDisabled,
  menteeProfileRequired,
  mentorNotApproved,
} from './bookings.errors.js';
import type { CreateGroupSessionInput } from './bookings.inputs.js';
import { groupReminderKey, reminderKeys } from './bookings.service.js';
import {
  BookingPartyUnavailableError,
  MenteeOverlapError,
  SlotTakenError,
} from './ports/booking.repository.js';
import {
  GROUP_SESSION_REPOSITORY,
  GroupSessionClosedError,
  GroupSessionFullError,
  type GroupSessionRepositoryPort,
} from './ports/group-session.repository.js';
import {
  MENTEE_PROFILE_PORT,
  type MenteeProfilePort,
} from './ports/mentee-profile.port.js';
import {
  NOTIFICATIONS_PORT,
  type NotificationsPort,
} from './ports/notifications.port.js';
import {
  sessionRoom,
  VIDEO_ROOM_PORT,
  type VideoRoomPort,
} from './ports/video-room.port.js';

const MAX_ADVANCE_MS = 90 * 24 * 3_600_000;
const LIST_LIMIT = 50;

export interface GroupSessionResponse {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsLeft: number;
  status: GroupSession['status'];
  mentor: GroupSession['mentor'];
}

/** A mentor sets the date and the seats; mentees take one without approval. */
@Injectable()
export class GroupSessionsService {
  private readonly logger = new Logger(GroupSessionsService.name);

  constructor(
    @Inject(GROUP_SESSION_REPOSITORY)
    private readonly repository: GroupSessionRepositoryPort,
    @Inject(MENTOR_SETTINGS_PORT)
    private readonly mentorSettings: MentorSettingsPort,
    @Inject(MENTEE_PROFILE_PORT)
    private readonly menteeProfile: MenteeProfilePort,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    @Inject(VIDEO_ROOM_PORT) private readonly rooms: VideoRoomPort,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** `enabled` lets the web hide the feature when there is no video server. */
  async listUpcoming(
    mentorId?: string,
  ): Promise<{ enabled: boolean; items: GroupSessionResponse[] }> {
    if (!this.rooms.enabled) return { enabled: false, items: [] };
    const sessions = await this.repository.listUpcoming(
      this.clock.now(),
      LIST_LIMIT,
      mentorId,
    );
    return { enabled: true, items: sessions.map(toResponse) };
  }

  async create(
    mentor: AuthUser,
    input: CreateGroupSessionInput,
  ): Promise<GroupSessionResponse> {
    if (!this.rooms.enabled) throw groupSessionsDisabled();
    const settings = await this.mentorSettings.findMentorSettings(mentor.id);
    if (settings?.status !== 'approved' || settings.userStatus !== 'active') {
      throw mentorNotApproved();
    }

    const now = this.clock.now().getTime();
    const startsAt = new Date(input.startsAt);
    if (
      startsAt.getTime() <= now ||
      startsAt.getTime() > now + MAX_ADVANCE_MS
    ) {
      throw groupSessionInvalidStart();
    }

    try {
      const session = await this.repository.create({
        mentorId: mentor.id,
        title: input.title,
        description: input.description ?? null,
        startsAt,
        endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60_000),
        durationMinutes: input.durationMinutes,
        capacity: input.capacity,
      });
      return toResponse(session);
    } catch (error) {
      if (error instanceof SlotTakenError) throw bookingSlotTaken();
      throw error;
    }
  }

  /** Who takes part; only for the mentor who runs it. */
  async attendees(
    mentor: AuthUser,
    sessionId: string,
  ): Promise<{ items: GroupAttendee[] }> {
    await this.loadOwn(mentor, sessionId);
    return { items: await this.repository.attendees(sessionId) };
  }

  async join(
    mentee: AuthUser,
    sessionId: string,
  ): Promise<{ bookingId: string }> {
    if (!this.rooms.enabled) throw groupSessionsDisabled();
    if (!(await this.menteeProfile.exists(mentee.id))) {
      throw menteeProfileRequired();
    }
    if (!(await this.repository.findById(sessionId))) {
      throw groupSessionNotFound();
    }

    let booking: Booking;
    try {
      booking = await this.repository.join(
        sessionId,
        mentee.id,
        this.clock.now(),
      );
    } catch (error) {
      if (error instanceof GroupSessionFullError) throw groupSessionFull();
      if (error instanceof MenteeOverlapError) throw bookingMenteeOverlap();
      // Neutral on purpose: it must not reveal a block (ADR-029).
      if (
        error instanceof GroupSessionClosedError ||
        error instanceof BookingPartyUnavailableError
      ) {
        throw groupSessionClosed();
      }
      throw error;
    }

    await this.notify(booking, 'group_joined', null);
    return { bookingId: booking.id };
  }

  async cancel(
    mentor: AuthUser,
    sessionId: string,
    reason: string | null,
  ): Promise<{ cancelledSeats: number }> {
    const session = await this.loadOwn(mentor, sessionId);
    if (session.endsAt <= this.clock.now()) throw groupSessionClosed();

    let seats: Booking[];
    try {
      seats = await this.repository.cancel(sessionId, this.clock.now(), reason);
    } catch (error) {
      if (error instanceof GroupSessionClosedError) throw groupSessionClosed();
      throw error;
    }

    await this.rooms.close(sessionRoom(sessionId));
    try {
      await this.notifications.withdraw([
        groupReminderKey(sessionId),
        ...seats.map((seat) => reminderKeys(seat.id)[0]),
      ]);
    } catch (error) {
      this.logFailure('Reminder withdrawal', error);
    }
    for (const seat of seats) await this.notify(seat, 'cancelled', reason);
    return { cancelledSeats: seats.length };
  }

  async muteAll(mentor: AuthUser, sessionId: string): Promise<void> {
    await this.loadOwn(mentor, sessionId);
    if (!this.rooms.enabled) throw groupSessionsDisabled();
    await this.rooms.muteOthers(sessionRoom(sessionId), mentor.id);
  }

  private async loadOwn(
    mentor: AuthUser,
    sessionId: string,
  ): Promise<GroupSession> {
    const session = await this.repository.findById(sessionId);
    // Same answer for "not yours": ids of other mentors are not confirmed.
    if (!session || session.mentor.id !== mentor.id) {
      throw groupSessionNotFound();
    }
    return session;
  }

  private async notify(
    booking: Booking,
    type: 'group_joined' | 'cancelled',
    reason: string | null,
  ): Promise<void> {
    try {
      await this.notifications.send({
        type,
        bookingId: booking.id,
        recipientEmail: booking.mentee.email,
        recipientName: booking.mentee.firstName ?? 'hola',
        counterpartName:
          [booking.mentor.firstName, booking.mentor.lastName]
            .filter(Boolean)
            .join(' ') || 'la mentora',
        offeringTitle: booking.offering.title,
        startsAt: booking.session.startsAt,
        endsAt: booking.session.endsAt,
        expiresAt: booking.expiresAt,
        timezone: booking.mentee.timezone,
        meetingUrl: null,
        reason,
      });
    } catch (error) {
      this.logFailure('Group session notification', error);
    }
  }

  private logFailure(what: string, error: unknown): void {
    this.logger.error(
      `${what} failed: ${error instanceof Error ? error.name : 'UnknownError'}`,
    );
  }
}

function toResponse(session: GroupSession): GroupSessionResponse {
  return {
    id: session.id,
    title: session.title,
    description: session.description,
    startsAt: session.startsAt.toISOString(),
    endsAt: session.endsAt.toISOString(),
    capacity: session.capacity,
    seatsLeft: Math.max(0, session.capacity - session.taken),
    status: session.status,
    mentor: session.mentor,
  };
}
