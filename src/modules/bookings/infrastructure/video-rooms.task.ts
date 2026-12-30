import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { CallsService } from '../application/calls.service.js';

const INTERVAL_MS = 5 * 60_000;

/** A forgotten tab must not keep a room (and its minutes) alive all night. */
@Injectable()
export class VideoRoomsTask {
  private readonly logger = new Logger(VideoRoomsTask.name);

  constructor(private readonly calls: CallsService) {}

  @Interval(INTERVAL_MS)
  async closeEnded(): Promise<void> {
    try {
      // Twice the interval: a late or skipped run leaves nothing open.
      await this.calls.closeEndedRooms(2 * INTERVAL_MS);
    } catch (error) {
      this.logger.error(
        `Closing video rooms failed: ${error instanceof Error ? error.name : 'UnknownError'}`,
      );
    }
  }
}
