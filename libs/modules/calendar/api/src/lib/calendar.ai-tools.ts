import {Injectable, OnModuleInit} from '@nestjs/common';
import {AiService, NO_PARAMETERS} from '@pd/api-core';
import {calendarEventInputSchema} from '@pd/contracts';
import {calendarEvents} from './calendar.schema';
import {CalendarService} from './calendar.service';

@Injectable()
export class CalendarAiTools implements OnModuleInit {
  constructor(
    private readonly ai: AiService,
    private readonly service: CalendarService,
  ) {}

  onModuleInit(): void {
    this.ai.registerTool({
      name: 'calendar_events',
      module: 'calendar',
      description:
        "The user's personal calendar events: title, day, start and end time, link and comment. " +
        'Use for "what is on my calendar", "what meetings do I have", "what is planned tomorrow", ' +
        '"show my events for the week", "analyze my calendar".',
      parameters: {
        type: 'object',
        properties: {
          from: {type: 'string', description: 'YYYY-MM-DD, inclusive'},
          to: {type: 'string', description: 'YYYY-MM-DD, inclusive'},
        },
      },
      handler: (userId, args) =>
        this.service.list(userId, args.from as string | undefined, args.to as string | undefined),
    });

    this.ai.registerTool({
      name: 'calendar_add',
      module: 'calendar',
      writes: true,
      undoTables: [calendarEvents],
      description:
        'Adds a calendar event. Use only when the user clearly asks to add a meeting/event. ' +
        'Times are HH:mm, day is YYYY-MM-DD. Link and comment are optional.',
      parameters: {
        type: 'object',
        properties: {
          title: {type: 'string'},
          day: {type: 'string', description: 'YYYY-MM-DD'},
          start: {type: 'string', description: 'HH:mm'},
          end: {type: 'string', description: 'HH:mm'},
          link: {type: 'string', nullable: true},
          comment: {type: 'string', nullable: true},
        },
        required: ['title', 'day', 'start', 'end'],
      },
      handler: (userId, args) =>
        this.service.create(userId, calendarEventInputSchema.parse(args)),
    });

    this.ai.registerTool({
      name: 'calendar_update',
      module: 'calendar',
      writes: true,
      undoTables: [calendarEvents],
      description:
        'Edits a calendar event by id. First call calendar_events to find the id.',
      parameters: {
        type: 'object',
        properties: {
          id: {type: 'string'},
          title: {type: 'string'},
          day: {type: 'string'},
          start: {type: 'string'},
          end: {type: 'string'},
          link: {type: 'string', nullable: true},
          comment: {type: 'string', nullable: true},
        },
        required: ['id'],
      },
      handler: async (userId, args) => {
        const {id, ...changes} = args;
        const current = (await this.service.list(userId)).find(event => event.id === id);
        if (!current) {
          throw new Error('Event not found — call calendar_events first');
        }
        return this.service.update(userId, String(id), {
          title: (changes.title as string) ?? current.title,
          day: (changes.day as string) ?? current.day,
          start: (changes.start as string) ?? current.start,
          end: (changes.end as string) ?? current.end,
          link: changes.link === undefined ? current.link : (changes.link as string | null),
          comment:
            changes.comment === undefined ? current.comment : (changes.comment as string | null),
        });
      },
    });
  }
}
