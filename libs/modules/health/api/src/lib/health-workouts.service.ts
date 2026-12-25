import {Inject, Injectable, NotFoundException} from '@nestjs/common';
import {DB, Database} from '@pd/api-core';
import {
  ValidWorkoutProgramInput,
  WorkoutProgram,
} from '@pd/contracts';
import {and, desc, eq} from 'drizzle-orm';
import {
  HealthWorkoutProgramRow,
  healthWorkoutPrograms,
} from './health-workouts.schema';

/** Workout programs: one encrypted Word or PDF file per tile. */
@Injectable()
export class HealthWorkoutsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string): Promise<WorkoutProgram[]> {
    const rows = await this.db
      .select()
      .from(healthWorkoutPrograms)
      .where(eq(healthWorkoutPrograms.userId, userId))
      .orderBy(desc(healthWorkoutPrograms.year), desc(healthWorkoutPrograms.month), desc(healthWorkoutPrograms.createdAt));
    return rows.map(toProgram);
  }

  async get(userId: string, id: string): Promise<WorkoutProgram> {
    const [row] = await this.db
      .select()
      .from(healthWorkoutPrograms)
      .where(and(eq(healthWorkoutPrograms.id, id), eq(healthWorkoutPrograms.userId, userId)))
      .limit(1);
    if (!row) {
      throw new NotFoundException('Workout program not found');
    }
    return toProgram(row);
  }

  async add(
    userId: string,
    input: ValidWorkoutProgramInput,
  ): Promise<WorkoutProgram> {
    const [row] = await this.db
      .insert(healthWorkoutPrograms)
      .values({
        userId,
        title: input.title,
        year: input.year,
        month: input.month,
        day: input.day,
        progress: input.progress,
        note: input.note,
        content: input.content,
      })
      .returning();
    return toProgram(row);
  }

  async update(
    userId: string,
    id: string,
    input: ValidWorkoutProgramInput,
  ): Promise<WorkoutProgram> {
    const [row] = await this.db
      .update(healthWorkoutPrograms)
      .set({
        title: input.title,
        year: input.year,
        month: input.month,
        day: input.day,
        progress: input.progress,
        note: input.note,
        content: input.content,
      })
      .where(and(eq(healthWorkoutPrograms.id, id), eq(healthWorkoutPrograms.userId, userId)))
      .returning();
    if (!row) {
      throw new NotFoundException('Workout program not found');
    }
    return toProgram(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(healthWorkoutPrograms)
      .where(and(eq(healthWorkoutPrograms.id, id), eq(healthWorkoutPrograms.userId, userId)))
      .returning({id: healthWorkoutPrograms.id});
    if (!deleted.length) {
      throw new NotFoundException('Workout program not found');
    }
  }
}

function toProgram(row: HealthWorkoutProgramRow): WorkoutProgram {
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    month: row.month,
    day: row.day,
    progress: row.progress,
    note: row.note,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}
