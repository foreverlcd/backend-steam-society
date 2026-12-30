import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { CallsService } from '../application/calls.service.js';

/** Looks an hour back, so a restart or a failed call leaves nothing open. */
const LOOKBACK_MS = 60 * 60_000;

/** The video server only knows rooms; who may be there is decided here. */
@Injectable()
export class VideoRoomsTask {
  private readonly logger = new Logger(VideoRoomsTask.name);

  constructor(private readonly calls: CallsService) {}

  /** A forgotten tab must not keep a room (and its minutes) alive all night. */
  @Interval(5 * 60_000)
  closeEnded(): Promise<void> {
    return this.run('Closing video rooms', () =>
      this.calls.closeEndedRooms(LOOKBACK_MS),
    );
  }

  @Interval(60_000)
  keepRemovedOut(): Promise<void> {
    return this.run('Checking removed people', () =>
      this.calls.keepRemovedOut(),
    );
  }

  private async run(what: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.error(
        `${what} failed: ${error instanceof Error ? error.name : 'UnknownError'}`,
      );
    }
  }
}
