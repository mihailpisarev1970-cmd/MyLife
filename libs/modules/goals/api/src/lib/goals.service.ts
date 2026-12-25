import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {DB, Database} from '@pd/api-core';
import {
  GOAL_PHOTO_TYPES,
  GOAL_PHOTOS_MAX,
  Goal,
  ValidGoalInput,
} from '@pd/contracts';
import {and, asc, eq} from 'drizzle-orm';
import {GoalPhotoRow, GoalRow, goalPhotos, goals} from './goals.schema';

/** CRUD for personal goals. API: `/api/goals`. */
@Injectable()
export class GoalsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(userId: string): Promise<Goal[]> {
    const rows = await this.db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(asc(goals.sortOrder), asc(goals.createdAt));
    const photos = await this.db
      .select()
      .from(goalPhotos)
      .where(eq(goalPhotos.userId, userId))
      .orderBy(asc(goalPhotos.createdAt));
    return rows.map(row => toGoal(row, photos.filter(photo => photo.goalId === row.id)));
  }

  async create(userId: string, input: ValidGoalInput): Promise<Goal> {
    const [row] = await this.db
      .insert(goals)
      .values({userId, ...fields(input)})
      .returning({id: goals.id});
    return this.get(userId, row.id);
  }

  async update(
    userId: string,
    id: string,
    input: ValidGoalInput,
  ): Promise<Goal> {
    const [row] = await this.db
      .update(goals)
      .set({...fields(input), updatedAt: new Date()})
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning({id: goals.id});
    if (!row) {
      throw new NotFoundException('Goal not found');
    }
    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const deleted = await this.db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning({id: goals.id});
    if (!deleted.length) {
      throw new NotFoundException('Goal not found');
    }
  }

  async reorder(userId: string, ids: string[]): Promise<Goal[]> {
    const owned = await this.db
      .select({id: goals.id})
      .from(goals)
      .where(eq(goals.userId, userId));
    const allowed = new Set(owned.map(row => row.id));
    for (let index = 0; index < ids.length; index++) {
      const id = ids[index];
      if (!allowed.has(id)) {
        throw new BadRequestException('Goal not found');
      }
      await this.db
        .update(goals)
        .set({sortOrder: index})
        .where(and(eq(goals.id, id), eq(goals.userId, userId)));
    }
    return this.list(userId);
  }

  async addPhoto(
    userId: string,
    goalId: string,
    file: {data: Buffer; mimeType: string},
  ): Promise<Goal> {
    if (!(GOAL_PHOTO_TYPES as readonly string[]).includes(file.mimeType)) {
      throw new BadRequestException('Expected JPEG, PNG or WebP image');
    }
    const owned = await this.db
      .select({id: goals.id})
      .from(goals)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
      .limit(1);
    if (!owned.length) {
      throw new NotFoundException('Goal not found');
    }
    const existing = await this.db
      .select({id: goalPhotos.id})
      .from(goalPhotos)
      .where(eq(goalPhotos.goalId, goalId));
    if (existing.length >= GOAL_PHOTOS_MAX) {
      throw new BadRequestException(`At most ${GOAL_PHOTOS_MAX} photos per goal`);
    }
    await this.db.insert(goalPhotos).values({
      userId,
      goalId,
      mimeType: file.mimeType,
      size: file.data.length,
      data: file.data,
    });
    return this.get(userId, goalId);
  }

  async removePhoto(userId: string, goalId: string, photoId: string): Promise<Goal> {
    const deleted = await this.db
      .delete(goalPhotos)
      .where(
        and(
          eq(goalPhotos.id, photoId),
          eq(goalPhotos.goalId, goalId),
          eq(goalPhotos.userId, userId),
        ),
      )
      .returning({id: goalPhotos.id});
    if (!deleted.length) {
      throw new NotFoundException('Photo not found');
    }
    return this.get(userId, goalId);
  }

  async photoFile(userId: string, photoId: string): Promise<{data: Buffer; mimeType: string}> {
    const [row] = await this.db
      .select()
      .from(goalPhotos)
      .where(and(eq(goalPhotos.id, photoId), eq(goalPhotos.userId, userId)))
      .limit(1);
    if (!row) {
      throw new NotFoundException('Photo not found');
    }
    return {data: row.data, mimeType: row.mimeType};
  }

  private async get(userId: string, id: string): Promise<Goal> {
    const goal = (await this.list(userId)).find(candidate => candidate.id === id);
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }
    return goal;
  }
}

function fields(input: ValidGoalInput) {
  return {
    horizon: input.horizon,
    title: input.title,
    description: input.description,
    progress: input.progress,
    dueDate: input.dueDate,
  };
}

function toGoal(row: GoalRow, photos: GoalPhotoRow[]): Goal {
  return {
    id: row.id,
    horizon: row.horizon,
    title: row.title,
    description: row.description,
    progress: row.progress,
    dueDate: row.dueDate,
    sortOrder: row.sortOrder,
    photos: photos.map(photo => ({
      id: photo.id,
      mimeType: photo.mimeType,
      size: photo.size,
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
