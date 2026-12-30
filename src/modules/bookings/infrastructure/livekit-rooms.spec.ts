import { createHmac } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LivekitRooms } from './livekit-rooms.js';

const SECRET = 'test-only-secret';

function rooms(values: Record<string, string>): LivekitRooms {
  return new LivekitRooms(
    {
      get: (key: string) => values[key],
    } as unknown as ConfigService,
    { now: () => new Date() },
  );
}

const configured = () =>
  rooms({
    LIVEKIT_URL: 'wss://demo.livekit.cloud/',
    LIVEKIT_API_KEY: 'key',
    LIVEKIT_API_SECRET: SECRET,
  });

function decode(token: string) {
  const [header, payload, signature] = token.split('.');
  expect(signature).toBe(
    createHmac('sha256', SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url'),
  );
  return JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
    exp: number;
    video: Record<string, unknown>;
  };
}

describe('LivekitRooms', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is off without credentials and then calls nothing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const off = rooms({});
    expect(off.enabled).toBe(false);
    await off.close('room');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs a token for one room that ends with the call', () => {
    const until = new Date('2030-01-01T00:00:00.000Z');
    const { url, token } = configured().access('session-1', {
      identity: 'user-1',
      name: 'Camila H.',
      host: false,
      canShareScreen: false,
      until,
    });
    expect(url).toBe('wss://demo.livekit.cloud');
    expect(decode(token)).toMatchObject({
      iss: 'key',
      sub: 'user-1',
      exp: until.getTime() / 1000,
      video: {
        room: 'session-1',
        roomJoin: true,
        canPublishSources: ['camera', 'microphone'],
      },
    });
    expect(decode(token).video).not.toHaveProperty('roomAdmin');
  });

  it('mutes the open microphones of everybody else', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return Response.json({
        participants: [
          { identity: 'mentor', tracks: [{ sid: 'a', source: 'MICROPHONE' }] },
          {
            identity: 'one',
            tracks: [
              { sid: 'b', source: 'MICROPHONE' },
              { sid: 'c', source: 'CAMERA' },
            ],
          },
          {
            identity: 'two',
            tracks: [{ sid: 'd', source: 'MICROPHONE', muted: true }],
          },
        ],
      });
    });
    await configured().muteOthers('session-1', 'mentor');
    expect(calls[0].url).toBe(
      'https://demo.livekit.cloud/twirp/livekit.RoomService/ListParticipants',
    );
    expect(calls.slice(1).map(({ body }) => body)).toEqual([
      { room: 'session-1', identity: 'one', track_sid: 'b', muted: true },
    ]);
  });

  it('never fails a cancellation because the video server is down', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => {
      throw new Error('down');
    });
    await expect(configured().close('session-1')).resolves.toBeUndefined();
  });
});
