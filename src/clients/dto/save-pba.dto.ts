import { IsString, MaxLength } from 'class-validator';

export class SavePbaDto {
  @IsString()
  @MaxLength(80000)
  document!: string;
}
