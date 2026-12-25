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
} from '@nestjs/common';
import {AuthUser, CurrentUser, ZodValidationPipe} from '@pd/api-core';
import {
  ValidWorkoutProgramInput,
  workoutProgramInputSchema,
  WorkoutProgram,
  WorkoutProgramInput,
} from '@pd/contracts';
import {HealthWorkoutsService} from './health-workouts.service';

/** Workout programs. API: `/api/medical/workout-programs`. */
@Controller('medical/workout-programs')
export class HealthWorkoutsController {
  constructor(private readonly workouts: HealthWorkoutsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<WorkoutProgram[]> {
    return this.workouts.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkoutProgram> {
    return this.workouts.get(user.id, id);
  }

  @Post()
  add(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(workoutProgramInputSchema)) input: WorkoutProgramInput,
  ): Promise<WorkoutProgram> {
    return this.workouts.add(user.id, input as ValidWorkoutProgramInput);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(workoutProgramInputSchema)) input: WorkoutProgramInput,
  ): Promise<WorkoutProgram> {
    return this.workouts.update(user.id, id, input as ValidWorkoutProgramInput);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.workouts.remove(user.id, id);
  }
}

