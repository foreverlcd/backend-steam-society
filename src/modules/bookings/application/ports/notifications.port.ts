export const NOTIFICATIONS_PORT = Symbol('NOTIFICATIONS_PORT');

export type BookingNotificationType =
  | 'requested'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'expired'
  | 'reminder'
  | 'group_joined';

export interface BookingNotification {
  type: BookingNotificationType;
  bookingId: string;
  /** Page of the call; by default the one of the booking. */
  callPath?: string;
  recipientEmail: string;
  recipientName: string;
  counterpartName: string;
  offeringTitle: string;
  startsAt: Date;
  endsAt: Date;
  expiresAt: Date;
  timezone: string;
  meetingUrl: string | null;
  reason: string | null;
  /** Idempotency key: notifying twice with it queues one e-mail. */
  dedupeKey?: string;
}

export interface NotificationsPort {
  send(notification: BookingNotification): Promise<void>;
  /** Drops notifications queued with these keys that were not sent yet. */
  withdraw(dedupeKeys: string[]): Promise<void>;
}
