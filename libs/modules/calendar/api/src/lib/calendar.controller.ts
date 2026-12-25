import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {AuthUser, CurrentUser, ZodValidationPipe} from '@pd/api-core';
import {
  CalendarEvent,
  CalendarEventInput,
  calendarEventInputSchema,
  ValidCalendarEventInput,
} from '@pd/contracts';
import {CalendarService} from './calendar.service';

@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<CalendarEvent[]> {
    return this.calendar.list(user.id, from, to);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(calendarEventInputSchema)) input: CalendarEventInput,
  ): Promise<CalendarEvent> {
    return this.calendar.create(user.id, input as ValidCalendarEventInput);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(calendarEventInputSchema)) input: CalendarEventInput,
  ): Promise<CalendarEvent> {
    return this.calendar.update(user.id, id, input as ValidCalendarEventInput);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.calendar.remove(user.id, id);
  }
}
