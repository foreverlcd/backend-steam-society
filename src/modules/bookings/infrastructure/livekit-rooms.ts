import { createHmac } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CLOCK, type Clock } from '../../../shared/clock/clock.js';
import type {
  VideoRoomAccess,
  VideoRoomGuest,
  VideoRoomPort,
} from '../application/ports/video-room.port.js';

const REQUEST_TIMEOUT_MS = 5_000;
const SERVER_TOKEN_SECONDS = 60;
const MICROPHONE = 'MICROPHONE';

interface RoomParticipant {
  identity: string;
  tracks?: Array<{ sid: string; source?: string; muted?: boolean }>;
}

/**
 * LiveKit Cloud or a self-hosted LiveKit server (ADR-030). Tokens are plain
 * HS256 JWTs and the server API is JSON over HTTPS, so no SDK is needed.
 */
@Injectable()
export class LivekitRooms implements VideoRoomPort {
  readonly enabled: boolean;
  private readonly logger = new Logger(LivekitRooms.name);
  private readonly url: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;

  constructor(
    config: ConfigService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.url = (config.get<string>('LIVEKIT_URL') ?? '').replace(/\/+$/, '');
    this.apiKey = config.get<string>('LIVEKIT_API_KEY') ?? '';
    this.apiSecret = config.get<string>('LIVEKIT_API_SECRET') ?? '';
    this.enabled = Boolean(this.url && this.apiKey && this.apiSecret);
  }

  access(room: string, guest: VideoRoomGuest): VideoRoomAccess {
    return {
      url: this.url,
      token: this.sign(Math.floor(guest.until.getTime() / 1000), {
        sub: guest.identity,
        name: guest.name,
        metadata: JSON.stringify({ host: guest.host }),
        video: {
          room,
          roomJoin: true,
          canSubscribe: true,
          canPublish: true,
          canPublishData: true,
          canPublishSources: [
            'camera',
            'microphone',
            ...(guest.canShareScreen
              ? ['screen_share', 'screen_share_audio']
              : []),
          ],
        },
      }),
    };
  }

  async close(room: string): Promise<void> {
    await this.quietly('DeleteRoom', room, { roomCreate: true }, { room });
  }

  async remove(room: string, identity: string): Promise<boolean> {
    return this.quietly(
      'RemoveParticipant',
      room,
      { roomAdmin: true, room },
      { room, identity },
    );
  }

  async muteOthers(room: string, keepIdentity: string): Promise<void> {
    const grant = { roomAdmin: true, room };
    const { participants = [] } = (await this.call('ListParticipants', grant, {
      room,
    })) as { participants?: RoomParticipant[] };

    await Promise.all(
      participants
        .filter(({ identity }) => identity !== keepIdentity)
        .flatMap(({ identity, tracks = [] }) =>
          tracks
            .filter((track) => track.source === MICROPHONE && !track.muted)
            .map((track) =>
              this.quietly('MutePublishedTrack', room, grant, {
                room,
                identity,
                track_sid: track.sid,
                muted: true,
              }),
            ),
        ),
    );
  }

  private async quietly(
    method: string,
    room: string,
    grant: Record<string, unknown>,
    body: Record<string, unknown>,
  ): Promise<boolean> {
    if (!this.enabled) return true;
    try {
      await this.call(method, grant, body);
      return true;
    } catch (error) {
      this.logger.warn(
        `LiveKit ${method} failed for ${room}: ${error instanceof Error ? error.message : 'UnknownError'}`,
      );
      return false;
    }
  }

  private async call(
    method: string,
    grant: Record<string, unknown>,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    const response = await fetch(
      `${this.url.replace(/^ws/, 'http')}/twirp/livekit.RoomService/${method}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.sign(
            this.seconds() + SERVER_TOKEN_SECONDS,
            { video: grant },
          )}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    // Nobody is in the room (it only exists while in use): nothing to do.
    if (response.status === 404) return {};
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  private seconds(): number {
    return Math.floor(this.clock.now().getTime() / 1000);
  }

  private sign(exp: number, claims: Record<string, unknown>): string {
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
      ...claims,
      iss: this.apiKey,
      // Tolerates a server clock slightly behind ours.
      nbf: this.seconds() - 10,
      exp,
    })}`;
    const signature = createHmac('sha256', this.apiSecret)
      .update(unsigned)
      .digest('base64url');
    return `${unsigned}.${signature}`;
  }
}
