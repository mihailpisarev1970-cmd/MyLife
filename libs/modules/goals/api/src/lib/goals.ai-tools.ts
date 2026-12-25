import {Injectable, OnModuleInit} from '@nestjs/common';
import {AiService, NO_PARAMETERS} from '@pd/api-core';
import {goalInputSchema} from '@pd/contracts';
import {goals} from './goals.schema';
import {GoalsService} from './goals.service';

/** AI access to My goals: reading, adding and editing goals and their progress. */
@Injectable()
export class GoalsAiTools implements OnModuleInit {
  constructor(
    private readonly ai: AiService,
    private readonly service: GoalsService,
  ) {}

  onModuleInit(): void {
    this.ai.registerTool({
      name: 'goals_list',
      module: 'goals',
      description:
        "The user's personal goals in four horizons: month, year, threeYears and fiveYears. " +
        'Each goal has id, horizon, title, description, progress 0–100, dueDate, createdAt. ' +
        'Use for questions like "what are my goals", "what did I plan for this year", ' +
        '"which goals are lagging", "analyze my goals".',
      parameters: NO_PARAMETERS,
      handler: userId => this.service.list(userId),
    });

    this.ai.registerTool({
      name: 'goals_add',
      module: 'goals',
      writes: true,
      undoTables: [goals],
      description:
        'Adds a personal goal. Use only when the user clearly asks to add a goal. If the horizon ' +
        'or title is unclear, ask before calling. progress is 0–100.',
      parameters: {
        type: 'object',
        properties: {
          horizon: {
            type: 'string',
            enum: ['month', 'year', 'threeYears', 'fiveYears'],
          },
          title: {type: 'string'},
          description: {type: 'string', nullable: true},
          progress: {type: 'integer', minimum: 0, maximum: 100},
          dueDate: {type: 'string', nullable: true, description: 'YYYY-MM-DD'},
        },
        required: ['horizon', 'title', 'progress'],
      },
      handler: (userId, args) =>
        this.service.create(userId, goalInputSchema.parse(args)),
    });

    this.ai.registerTool({
      name: 'goals_update',
      module: 'goals',
      writes: true,
      undoTables: [goals],
      description:
        'Edits an existing goal by id, including its progress. First call goals_list to find the ' +
        'id. Send only the fields to change.',
      parameters: {
        type: 'object',
        properties: {
          id: {type: 'string'},
          horizon: {
            type: 'string',
            enum: ['month', 'year', 'threeYears', 'fiveYears'],
          },
          title: {type: 'string'},
          description: {type: 'string', nullable: true},
          progress: {type: 'integer', minimum: 0, maximum: 100},
          dueDate: {type: 'string', nullable: true, description: 'YYYY-MM-DD'},
        },
        required: ['id'],
      },
      handler: async (userId, args) => {
        const {id, ...changes} = args;
        const current = (await this.service.list(userId)).find(
          goal => goal.id === id,
        );
        if (!current) {
          throw new Error('Goal not found — call goals_list first');
        }
        return this.service.update(userId, String(id), {
          horizon: (changes.horizon as typeof current.horizon) ?? current.horizon,
          title: (changes.title as string) ?? current.title,
          description:
            changes.description === undefined
              ? current.description
              : (changes.description as string | null),
          progress: Number(changes.progress ?? current.progress),
          dueDate:
            changes.dueDate === undefined
              ? current.dueDate
              : (changes.dueDate as string | null),
        });
      },
    });
  }
}
