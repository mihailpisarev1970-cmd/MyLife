import {Module} from '@nestjs/common';
import {CalendarAiTools} from './calendar.ai-tools';
import {CalendarController} from './calendar.controller';
import {CalendarService} from './calendar.service';

@Module({
  controllers: [CalendarController],
  providers: [CalendarService, CalendarAiTools],
})
export class CalendarModule {}
