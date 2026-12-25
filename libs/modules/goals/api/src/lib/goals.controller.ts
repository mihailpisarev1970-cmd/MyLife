import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {FileInterceptor} from '@nestjs/platform-express';
import {AuthUser, CurrentUser, ZodValidationPipe} from '@pd/api-core';
import {
  Goal,
  GoalInput,
  GOAL_PHOTO_MAX_BYTES,
  goalInputSchema,
  ValidGoalInput,
} from '@pd/contracts';
import {GoalsService} from './goals.service';

/** Personal goals in four horizons. API: `/api/goals`. */
@Controller('goals')
export class GoalsController {
  constructor(private readonly goals: GoalsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Goal[]> {
    return this.goals.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(goalInputSchema)) input: GoalInput,
  ): Promise<Goal> {
    return this.goals.create(user.id, input as ValidGoalInput);
  }

  @Put('reorder')
  reorder(
    @CurrentUser() user: AuthUser,
    @Body() body: {ids: string[]},
  ): Promise<Goal[]> {
    return this.goals.reorder(user.id, body.ids ?? []);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(goalInputSchema)) input: GoalInput,
  ): Promise<Goal> {
    return this.goals.update(user.id, id, input as ValidGoalInput);
  }

  @Post(':id/photos')
  @UseInterceptors(
    FileInterceptor('file', {limits: {fileSize: GOAL_PHOTO_MAX_BYTES}}),
  )
  addPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: {buffer: Buffer; mimetype: string} | undefined,
  ): Promise<Goal> {
    if (!file) {
      throw new BadRequestException('Expected an image in the "file" field');
    }
    return this.goals.addPhoto(user.id, id, {
      data: file.buffer,
      mimeType: file.mimetype,
    });
  }

  @Get('photos/:photoId')
  @Header('Cache-Control', 'private, max-age=86400')
  async photo(
    @CurrentUser() user: AuthUser,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    const {data, mimeType} = await this.goals.photoFile(user.id, photoId);
    return new StreamableFile(data, {type: mimeType});
  }

  @Delete(':id/photos/:photoId')
  removePhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ): Promise<Goal> {
    return this.goals.removePhoto(user.id, id, photoId);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.goals.remove(user.id, id);
  }
}
