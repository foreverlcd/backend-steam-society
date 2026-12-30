import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Clock } from '../../../shared/clock/clock.js';
import type { AuthUser } from '../../auth/auth.types.js';
import type { Booking } from '../domain/booking.js';
import { CallsService } from './calls.service.js';
import type { BookingRepositoryPort } from './ports/booking.repository.js';
import type { GroupSessionRepositoryPort } from './ports/group-session.repository.js';
import type { VideoRoomPort } from './ports/video-room.port.js';
import type {
  CallSignalingPort,
  IceServersPort,
} from './ports/call-signaling.port.js';

const NOW = new Date('2026-11-20T15:00:00.000Z');

const mentee: AuthUser = {
  id: 'mentee-1',
  email: 'mentee@example.com',
  role: 'mentee',
  status: 'active',
  firstName: null,
  lastName: null,
  birthDate: null,
  emailVerified: true,
  mfaEnabled: false,
  guardianConsentPending: false,
};

function openBooking(): Booking {
  return {
    id: 'booking-1',
    menteeId: 'mentee-1',
    status: 'confirmed',
    offering: { type: 'one_to_one' },
    session: {
      mentorId: 'mentor-1',
      status: 'open',
      startsAt: new Date(NOW.getTime() - 5 * 60_000),
      endsAt: new Date(NOW.getTime() + 55 * 60_000),
      meetingUrl: null,
    },
  } as unknown as Booking;
}

describe('CallsService.join session check', () => {
  let service: CallsService;
  const leave = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    leave.mockClear();
    const repository = {
      findById: async () => openBooking(),
    } as unknown as BookingRepositoryPort;
    const signaling = {
      join: () => leave,
    } as unknown as CallSignalingPort;
    const clock: Clock = { now: () => new Date() };
    service = new CallsService(
      repository,
      signaling,
      {} as IceServersPort,
      clock,
      { enabled: false } as VideoRoomPort,
      {} as GroupSessionRepositoryPort,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ends the stream at the next ping once the session is gone', async () => {
    let alive = true;
    const stream = await service.join(mentee, 'booking-1', async () => alive);
    const events: string[] = [];
    let completed = false;
    stream.subscribe({
      next: (event) => events.push(event.type),
      complete: () => {
        completed = true;
      },
    });

    await vi.advanceTimersByTimeAsync(25_000);
    expect(events).toEqual(['ping']);
    expect(completed).toBe(false);

    alive = false;
    await vi.advanceTimersByTimeAsync(25_000);
    expect(completed).toBe(true);
    expect(leave).toHaveBeenCalled();
  });

  it('keeps the stream while the session lives', async () => {
    const stream = await service.join(mentee, 'booking-1', async () => true);
    let completed = false;
    stream.subscribe({
      complete: () => {
        completed = true;
      },
    });

    await vi.advanceTimersByTimeAsync(5 * 25_000);
    expect(completed).toBe(false);
  });
});

describe('CallsService.info without a video server', () => {
  it('keeps 1:1 calls working peer to peer', async () => {
    const stun = [{ urls: ['stun:example.org'] }];
    const service = new CallsService(
      {
        findById: async () => ({
          ...openBooking(),
          mentor: { firstName: 'Ana', lastName: null },
        }),
      } as unknown as BookingRepositoryPort,
      {} as CallSignalingPort,
      { forCall: async () => stun } as unknown as IceServersPort,
      { now: () => NOW },
      { enabled: false } as VideoRoomPort,
      {} as GroupSessionRepositoryPort,
    );
    await expect(service.info(mentee, 'booking-1')).resolves.toMatchObject({
      open: true,
      room: null,
      iceServers: stun,
    });
  });
});

describe('CallsService.keepRemovedOut', () => {
  it('puts out again whoever lost her seat in an open group', async () => {
    const remove = vi.fn().mockResolvedValue(true);
    const findSeatsLeftInOpenGroups = vi
      .fn()
      .mockResolvedValue([{ id: 'seat', sessionId: 's1' }]);
    const service = new CallsService(
      { findSeatsLeftInOpenGroups } as unknown as BookingRepositoryPort,
      {} as CallSignalingPort,
      {} as IceServersPort,
      { now: () => NOW },
      { enabled: true, remove } as unknown as VideoRoomPort,
      {} as GroupSessionRepositoryPort,
    );
    await service.keepRemovedOut();
    expect(remove).toHaveBeenCalledWith('session-s1', 'seat');
  });
});
