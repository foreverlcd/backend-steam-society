import { Inject, Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CLOCK, type Clock } from '../../../shared/clock/clock.js';
import type { AuthUser } from '../../auth/auth.types.js';
import type { Booking, BookingParticipant } from '../domain/booking.js';
import {
  bookingForbidden,
  bookingNotFound,
  callNotOpen,
  callUnavailable,
  groupSessionNotFound,
  groupSessionsDisabled,
} from './bookings.errors.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepositoryPort,
} from './ports/booking.repository.js';
import {
  GROUP_SESSION_REPOSITORY,
  type GroupSessionRepositoryPort,
} from './ports/group-session.repository.js';
import {
  sessionRoom,
  VIDEO_ROOM_PORT,
  type VideoRoomAccess,
  type VideoRoomPort,
} from './ports/video-room.port.js';
import {
  CALL_SIGNALING_PORT,
  ICE_SERVERS_PORT,
  type CallEvent,
  type CallSignal,
  type CallSignalingPort,
  type IceServer,
  type IceServersPort,
} from './ports/call-signaling.port.js';

/** Participants can enter a bit early to test camera and microphone. */
export const CALL_OPENS_BEFORE_MS = 15 * 60_000;
/** Sessions that run over still have time to finish. */
export const CALL_CLOSES_AFTER_MS = 30 * 60_000;
const PING_INTERVAL_MS = 25_000;

const ROOM_PASS_MS = 2 * 60_000;

export interface CallInfo {
  /** Null for the mentor of a group: she has no seat of her own. */
  bookingId: string | null;
  sessionId: string;
  kind: 'one_to_one' | 'group';
  role: 'mentee' | 'mentor';
  offeringTitle: string;
  peerName: string;
  startsAt: string;
  endsAt: string;
  opensAt: string;
  closesAt: string;
  open: boolean;
  /** External link the mentor may have shared, as a plan B. */
  meetingUrl: string | null;
  /** Only while the call is open (TURN credentials are short-lived). */
  iceServers: IceServer[];
  /** Video server room, while open; null = peer to peer (1:1 only). */
  room: VideoRoomAccess | null;
}

interface CallAccess {
  booking: Booking;
  role: 'mentee' | 'mentor';
  peerId: string;
  opensAt: Date;
  closesAt: Date;
}

@Injectable()
export class CallsService {
  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly repository: BookingRepositoryPort,
    @Inject(CALL_SIGNALING_PORT)
    private readonly signaling: CallSignalingPort,
    @Inject(ICE_SERVERS_PORT) private readonly ice: IceServersPort,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(VIDEO_ROOM_PORT) private readonly rooms: VideoRoomPort,
    @Inject(GROUP_SESSION_REPOSITORY)
    private readonly groups: GroupSessionRepositoryPort,
  ) {}

  async info(user: AuthUser, bookingId: string): Promise<CallInfo> {
    const access = await this.access(user, bookingId);
    const open = this.isOpen(access);
    const { booking } = access;
    const group = booking.offering.type === 'group';
    if (group && !this.rooms.enabled) throw groupSessionsDisabled();
    const inRoom = open && this.rooms.enabled;
    const peer = access.role === 'mentee' ? booking.mentor : booking.mentee;

    return {
      bookingId: booking.id,
      sessionId: booking.session.id,
      kind: booking.offering.type,
      role: access.role,
      offeringTitle: booking.offering.title,
      peerName: fullName(
        peer,
        access.role === 'mentee' ? 'Tu mentora' : 'Tu mentee',
      ),
      startsAt: booking.session.startsAt.toISOString(),
      endsAt: booking.session.endsAt.toISOString(),
      opensAt: access.opensAt.toISOString(),
      closesAt: access.closesAt.toISOString(),
      open,
      meetingUrl: booking.session.meetingUrl,
      iceServers: open && !inRoom ? await this.ice.forCall() : [],
      room: inRoom
        ? this.rooms.access(sessionRoom(booking.session.id), {
            // Everybody in the room sees it: in a group, never a user id.
            identity: group && access.role === 'mentee' ? booking.id : user.id,
            name: group
              ? groupName(booking.mentee)
              : access.role === 'mentee'
                ? fullName(booking.mentee, 'Tu mentee')
                : fullName(booking.mentor, 'Tu mentora'),
            host: access.role === 'mentor',
            canShareScreen: !group,
            until: this.passUntil(access.closesAt),
          })
        : null,
    };
  }

  /** The mentor of a group session enters by the session itself. */
  async groupInfo(mentor: AuthUser, sessionId: string): Promise<CallInfo> {
    const session = await this.groups.findById(sessionId);
    if (!session || session.mentor.id !== mentor.id) {
      throw groupSessionNotFound();
    }
    if (session.status !== 'open') throw callUnavailable();
    if (!this.rooms.enabled) throw groupSessionsDisabled();

    const { opensAt, closesAt } = callWindow(session);
    const open = this.isOpen({ opensAt, closesAt });
    return {
      bookingId: null,
      sessionId: session.id,
      kind: 'group',
      role: 'mentor',
      offeringTitle: session.title,
      peerName: 'tu grupo',
      startsAt: session.startsAt.toISOString(),
      endsAt: session.endsAt.toISOString(),
      opensAt: opensAt.toISOString(),
      closesAt: closesAt.toISOString(),
      open,
      meetingUrl: null,
      iceServers: [],
      room: open
        ? this.rooms.access(sessionRoom(session.id), {
            identity: mentor.id,
            name:
              [session.mentor.firstName, session.mentor.lastName]
                .filter(Boolean)
                .join(' ') || 'Mentora',
            host: true,
            canShareScreen: true,
            until: this.passUntil(closesAt),
          })
        : null,
    };
  }

  /**
   * Only for entering: whoever is inside stays. Short, because LiveKit does
   * not cancel a pass already issued (see keepRemovedOut).
   */
  private passUntil(closesAt: Date): Date {
    return new Date(
      Math.min(closesAt.getTime(), this.clock.now().getTime() + ROOM_PASS_MS),
    );
  }

  /**
   * Someone removed could still enter with a pass issued before: put her out
   * again while the room is open.
   */
  async keepRemovedOut(): Promise<void> {
    if (!this.rooms.enabled) return;
    const now = this.clock.now().getTime();
    const seats = await this.repository.findSeatsLeftInOpenGroups(
      new Date(now + CALL_OPENS_BEFORE_MS),
      new Date(now - CALL_CLOSES_AFTER_MS),
    );
    await Promise.all(
      seats.map(({ id, sessionId }) =>
        this.rooms.remove(sessionRoom(sessionId), id),
      ),
    );
  }

  /** Closes the rooms whose time ran out during the last `lookbackMs`. */
  async closeEndedRooms(lookbackMs: number): Promise<void> {
    if (!this.rooms.enabled) return;
    const to = this.clock.now().getTime() - CALL_CLOSES_AFTER_MS;
    const ended = await this.repository.findSessionsToClose(
      new Date(to - lookbackMs),
      new Date(to),
    );
    await Promise.all(ended.map((id) => this.rooms.close(sessionRoom(id))));
  }

  /**
   * Event stream of one participant; leaving the call ends it. The stream
   * re-checks the login session on every ping and ends once it is gone, so
   * signing out elsewhere (or a password reset) also cuts the call.
   */
  async join(
    user: AuthUser,
    bookingId: string,
    sessionAlive: () => Promise<boolean> = async () => true,
  ): Promise<Observable<CallEvent>> {
    const access = await this.openAccess(user, bookingId);
    const closesInMs = access.closesAt.getTime() - this.clock.now().getTime();

    return new Observable<CallEvent>((subscriber) => {
      const leave = this.signaling.join(bookingId, user.id, {
        push: (event) => subscriber.next(event),
        close: () => subscriber.complete(),
      });
      // Keeps proxies from closing an idle stream.
      const ping = setInterval(() => {
        subscriber.next({ type: 'ping' });
        void sessionAlive().then((alive) => {
          if (!alive) subscriber.complete();
        });
      }, PING_INTERVAL_MS);
      const closing = setTimeout(() => subscriber.complete(), closesInMs);

      return () => {
        clearInterval(ping);
        clearTimeout(closing);
        leave();
      };
    });
  }

  async signal(
    user: AuthUser,
    bookingId: string,
    data: CallSignal,
  ): Promise<{ delivered: boolean }> {
    const access = await this.openAccess(user, bookingId);
    const delivered = this.signaling.send(bookingId, access.peerId, {
      type: 'signal',
      data,
    });
    return { delivered };
  }

  private async openAccess(
    user: AuthUser,
    bookingId: string,
  ): Promise<CallAccess> {
    const access = await this.access(user, bookingId);
    // Groups only exist on the video server; here they would ring the mentor.
    if (access.booking.offering.type === 'group') throw callUnavailable();
    if (!this.isOpen(access)) throw callNotOpen();
    return access;
  }

  private async access(user: AuthUser, bookingId: string): Promise<CallAccess> {
    const booking = await this.repository.findById(bookingId);
    if (!booking) throw bookingNotFound();

    let role: CallAccess['role'];
    if (user.role === 'mentee' && booking.menteeId === user.id) {
      role = 'mentee';
    } else if (user.role === 'mentor' && booking.session.mentorId === user.id) {
      role = 'mentor';
    } else {
      throw bookingForbidden();
    }

    if (booking.status !== 'confirmed' || booking.session.status !== 'open') {
      throw callUnavailable();
    }

    return {
      booking,
      role,
      peerId: role === 'mentee' ? booking.session.mentorId : booking.menteeId,
      ...callWindow(booking.session),
    };
  }

  private isOpen(access: Pick<CallAccess, 'opensAt' | 'closesAt'>): boolean {
    const now = this.clock.now().getTime();
    return now >= access.opensAt.getTime() && now < access.closesAt.getTime();
  }
}

function callWindow(session: { startsAt: Date; endsAt: Date }) {
  return {
    opensAt: new Date(session.startsAt.getTime() - CALL_OPENS_BEFORE_MS),
    closesAt: new Date(session.endsAt.getTime() + CALL_CLOSES_AFTER_MS),
  };
}

/** "Camila H.": strangers in a group, some underage, do not see surnames. */
function groupName({ firstName, lastName }: BookingParticipant): string {
  const initial = lastName?.trim().charAt(0);
  return firstName
    ? `${firstName}${initial ? ` ${initial}.` : ''}`
    : 'Participante';
}

function fullName(participant: BookingParticipant, fallback: string): string {
  const name = [participant.firstName, participant.lastName]
    .filter(Boolean)
    .join(' ');
  return name || fallback;
}
