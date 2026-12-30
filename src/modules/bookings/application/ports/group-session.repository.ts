import type { Booking } from '../../domain/booking.js';
import type {
  GroupAttendee,
  GroupSession,
} from '../../domain/group-session.js';

export const GROUP_SESSION_REPOSITORY = Symbol('GROUP_SESSION_REPOSITORY');

export interface CreateGroupSessionData {
  mentorId: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  capacity: number;
}

/** Every seat is taken. */
export class GroupSessionFullError extends Error {
  constructor() {
    super('The group session has no seats left');
    this.name = 'GroupSessionFullError';
  }
}

/** Cancelled, already over, or closed to this person. */
export class GroupSessionClosedError extends Error {
  constructor() {
    super('The group session does not take this booking');
    this.name = 'GroupSessionClosedError';
  }
}

export interface GroupSessionRepositoryPort {
  /** Throws SlotTakenError if the mentor has another session at that time. */
  create(data: CreateGroupSessionData): Promise<GroupSession>;
  findById(id: string): Promise<GroupSession | null>;
  /** Open sessions that have not ended, soonest first. */
  listUpcoming(
    now: Date,
    limit: number,
    mentorId?: string,
  ): Promise<GroupSession[]>;
  attendees(sessionId: string): Promise<GroupAttendee[]>;
  /** Takes a seat, already confirmed. */
  join(sessionId: string, menteeId: string, now: Date): Promise<Booking>;
  /** Cancels the session and its seats; returns the seats that were taken. */
  cancel(
    sessionId: string,
    now: Date,
    reason: string | null,
  ): Promise<Booking[]>;
}
