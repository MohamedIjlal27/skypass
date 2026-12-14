import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import type { components } from '@skypass/data-access';
import { MEAL_PREFERENCES } from '@skypass/domain';

type PreferencesPatchDto = components['schemas']['PreferencesPatch'];

/** Runtime validation for the generated PreferencesPatch type; `implements` fails the build if they drift. */
export class PreferencesPatchBody implements PreferencesPatchDto {
  @IsOptional()
  @IsIn(MEAL_PREFERENCES)
  meal?: PreferencesPatchDto['meal'];

  @IsOptional()
  @IsBoolean()
  wheelchairAssistance?: boolean;
}
