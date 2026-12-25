import {Injectable, OnModuleInit} from '@nestjs/common';
import {AiService, NO_PARAMETERS} from '@pd/api-core';
import {workoutProgramInputSchema} from '@pd/contracts';
import {healthWorkoutPrograms} from './health-workouts.schema';
import {HealthWorkoutsService} from './health-workouts.service';

/** AI access to My workouts: reading, adding and editing training programs. */
@Injectable()
export class HealthWorkoutsAiTools implements OnModuleInit {
  constructor(
    private readonly ai: AiService,
    private readonly workouts: HealthWorkoutsService,
  ) {}

  onModuleInit(): void {
    this.ai.registerTool({
      name: 'health_workouts_list',
      module: 'health',
      description:
        "The user's workout programs in Health → My workouts, grouped by year and month. " +
        'Each item has id, title, year, month (1–12), day, progress 0–100, note and a short ' +
        'snippet of the program. Use for "what are my workouts", "show my training plan", ' +
        '"what did I plan in March", "analyze my workouts". To read the full program use ' +
        'health_workouts_get.',
      parameters: NO_PARAMETERS,
      handler: async userId => {
        const programs = await this.workouts.list(userId);
        return programs.map(program => ({
          ...program,
          snippet: program.content.trim().slice(0, 400),
          content: undefined,
        }));
      },
    });

    this.ai.registerTool({
      name: 'health_workouts_get',
      module: 'health',
      description:
        'Reads the full text of one workout program by id. First call health_workouts_list to ' +
        'find the id. Use when the user asks about the content of a concrete program or asks to ' +
        'analyze a training plan.',
      parameters: {
        type: 'object',
        properties: {id: {type: 'string', description: 'Workout program id'}},
        required: ['id'],
      },
      handler: (userId, args) =>
        this.workouts.get(userId, String(args.id ?? '')),
    });

    this.ai.registerTool({
      name: 'health_workouts_add',
      module: 'health',
      writes: true,
      undoTables: [healthWorkoutPrograms],
      description:
        'Adds a workout entry to Health → My workouts. Use when the user asks to record a ' +
        'workout/training program. day is YYYY-MM-DD; year and month must match it. ' +
        'progress is 0–100; content is the full program text.',
      parameters: {
        type: 'object',
        properties: {
          title: {type: 'string'},
          day: {type: 'string', description: 'YYYY-MM-DD'},
          year: {type: 'integer'},
          month: {type: 'integer', minimum: 1, maximum: 12},
          progress: {type: 'integer', minimum: 0, maximum: 100},
          note: {type: 'string', nullable: true},
          content: {type: 'string'},
        },
        required: ['title', 'day', 'year', 'month', 'progress', 'content'],
      },
      handler: (userId, args) =>
        this.workouts.add(userId, workoutProgramInputSchema.parse(args)),
    });

    this.ai.registerTool({
      name: 'health_workouts_update',
      module: 'health',
      writes: true,
      undoTables: [healthWorkoutPrograms],
      description:
        'Edits a workout entry by id. First call health_workouts_list to find the id. ' +
        'Send only the fields to change; the rest stay as they are.',
      parameters: {
        type: 'object',
        properties: {
          id: {type: 'string'},
          title: {type: 'string'},
          day: {type: 'string', description: 'YYYY-MM-DD'},
          year: {type: 'integer'},
          month: {type: 'integer', minimum: 1, maximum: 12},
          progress: {type: 'integer', minimum: 0, maximum: 100},
          note: {type: 'string', nullable: true},
          content: {type: 'string'},
        },
        required: ['id'],
      },
      handler: async (userId, args) => {
        const {id, ...changes} = args;
        const current = await this.workouts.get(userId, String(id ?? ''));
        const input = workoutProgramInputSchema.parse({
          title: changes.title ?? current.title,
          day: changes.day ?? current.day,
          year: changes.year ?? current.year,
          month: changes.month ?? current.month,
          progress: changes.progress ?? current.progress,
          note: changes.note === undefined ? current.note : changes.note,
          content: changes.content ?? current.content,
        });
        return this.workouts.update(userId, String(id ?? ''), input);
      },
    });

    this.ai.registerTool({
      name: 'health_workouts_remove',
      module: 'health',
      writes: true,
      undoTables: [healthWorkoutPrograms],
      description:
        'Deletes a workout entry by id. First call health_workouts_list to find the id.',
      parameters: {
        type: 'object',
        properties: {id: {type: 'string'}},
        required: ['id'],
      },
      handler: async (userId, args) => {
        await this.workouts.remove(userId, String(args.id ?? ''));
        return {deleted: true, id: args.id};
      },
    });
  }
}
