import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ANALYTICS_EVENTS, type AnalyticsEventName } from './events';

export class AnalyticsEventDto {
  @IsIn(ANALYTICS_EVENTS) name!: AnalyticsEventName;
  @IsUUID('4') installId!: string;
  @IsISO8601({ strict: true }) at!: string;
  @IsIn(['en', 'ar']) language!: 'en' | 'ar';
  @IsIn(['ios', 'android', 'web']) platform!: 'ios' | 'android' | 'web';
}

export class AnalyticsBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AnalyticsEventDto)
  events!: AnalyticsEventDto[];
}
