import {Module} from '@nestjs/common';
import {GoalsAiTools} from './goals.ai-tools';
import {GoalsController} from './goals.controller';
import {GoalsService} from './goals.service';

/** Personal goals: month, year, three years, five years. API: `/api/goals`. */
@Module({
  controllers: [GoalsController],
  providers: [GoalsService, GoalsAiTools],
})
export class GoalsModule {}
