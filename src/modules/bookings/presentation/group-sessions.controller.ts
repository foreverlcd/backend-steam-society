import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { RequireVerifiedEmail } from '../../../shared/http/account-policy.decorators.js';
import { Public } from '../../../shared/http/public.decorator.js';
import { Roles } from '../../../shared/http/roles.decorator.js';
import type { AuthUser } from '../../auth/auth.types.js';
import { CurrentUser } from '../../auth/current-user.decorator.js';
import { CallsService } from '../application/calls.service.js';
import { GroupSessionsService } from '../application/group-sessions.service.js';
import {
  cancelBookingSchema,
  createGroupSessionSchema,
  listGroupSessionsQuerySchema,
  type CancelBookingBody,
  type CreateGroupSessionBody,
  type ListGroupSessionsQuery,
} from './bookings.schemas.js';

/** Sessions of one mentor with several mentees (ADR-030). */
@Controller('group-sessions')
export class GroupSessionsController {
  constructor(
    private readonly groups: GroupSessionsService,
    private readonly calls: CallsService,
  ) {}

  @Public()
  @Get()
  list(
    @Query({ schema: listGroupSessionsQuerySchema })
    query: ListGroupSessionsQuery,
  ) {
    return this.groups.listUpcoming(query.mentorId);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @Roles('mentor')
  @RequireVerifiedEmail()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createGroupSessionSchema }) body: CreateGroupSessionBody,
  ) {
    return this.groups.create(user, body);
  }

  @Get(':id/attendees')
  @Roles('mentor')
  attendees(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.groups.attendees(user, id);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/join')
  @Roles('mentee')
  @RequireVerifiedEmail()
  join(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.groups.join(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Roles('mentor')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body({ schema: cancelBookingSchema }) body: CancelBookingBody,
  ) {
    return this.groups.cancel(user, id, body.reason ?? null);
  }

  /** The mentor's way in; mentees enter through their booking. */
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':id/call')
  @Roles('mentor')
  call(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.calls.groupInfo(user, id);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post(':id/call/mute-all')
  @HttpCode(204)
  @Roles('mentor')
  muteAll(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.groups.muteAll(user, id);
  }
}
