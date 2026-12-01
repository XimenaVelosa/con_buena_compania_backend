import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { ACTIVITY_IDS } from '../activities-catalog.js';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class TaxiContactDto {
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsString()
  @Transform(trim)
  @Matches(/^\+?[\d\s().-]{7,40}$/)
  phone!: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(160)
  company?: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(20)
  plate?: string;
}

export class ActivityTimeRangeDto {
  @IsIn(ACTIVITY_IDS)
  activityId!: string;

  @IsArray()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsIn(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], { each: true })
  days!: string[];

  @Type(() => Number)
  @IsIn([2, 4, 8])
  hoursPerDay!: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([2, 4, 8])
  requestedHoursPerDay?: number;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime!: string;
}

export class ActivitySelectionDto {
  @IsString()
  catalogVersion!: string;

  @Matches(/^[a-f0-9]{64}$/)
  catalogHash!: string;

  @IsArray()
  @ArrayMaxSize(ACTIVITY_IDS.length)
  @ArrayUnique()
  @IsIn(ACTIVITY_IDS, { each: true })
  selectedIds!: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ACTIVITY_IDS.length)
  @ValidateNested({ each: true })
  @Type(() => ActivityTimeRangeDto)
  timeRanges?: ActivityTimeRangeDto[];

  @IsIn(['pending', 'trusted-taxi', 'authorize-taxi', 'not-needed'])
  transportMode!: 'pending' | 'trusted-taxi' | 'authorize-taxi' | 'not-needed';

  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => TaxiContactDto)
  taxiContacts!: TaxiContactDto[];

  @IsBoolean()
  taxiCoordinationAuthorized!: boolean;

  @ValidateIf((data: ActivitySelectionDto) => data.transportMode === 'authorize-taxi')
  @IsString()
  @Transform(trim)
  @MinLength(2)
  @MaxLength(160)
  taxiAuthorizationName?: string;
}
