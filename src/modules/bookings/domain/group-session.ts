import type { SessionStatus } from './booking.js';

export const GROUP_MIN_CAPACITY = 2;
/** Fits the video plan of the pilot (100 people connected at once). */
export const GROUP_MAX_CAPACITY = 50;

/** One mentor with several mentees; each seat is a confirmed booking. */
export interface GroupSession {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  /** Confirmed seats. */
  taken: number;
  status: SessionStatus;
  mentor: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    headline: string | null;
  };
}

export interface GroupAttendee {
  bookingId: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
}
