import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateServiceOrderDto {
  @IsUUID()
  companionUserId!: string;

  @IsString()
  @MaxLength(200)
  activity!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  serviceDate!: string;

  @Matches(/^\d{2}:\d{2}$/)
  startTime!: string;

  @IsIn([2, 4, 8])
  hours!: number;

  @IsString()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
