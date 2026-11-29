import { Equals, IsBoolean, IsEmail, IsIn, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

export class DataAuthorizationDto {
  @Equals(true)
  personalData!: boolean;

  @Equals(true)
  truthfulness!: boolean;

  @IsBoolean()
  sensitiveData!: boolean;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(160)
  signerName!: string;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(4)
  @MaxLength(40)
  idNumber!: string;

  @IsEmail()
  @MaxLength(160)
  email!: string;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(7)
  @MaxLength(40)
  phone!: string;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  authorizationDate!: string;

  @IsIn(['titular', 'representante'])
  signerRole!: 'titular' | 'representante';

  @ValidateIf((data: DataAuthorizationDto) => data.signerRole === 'representante')
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(10)
  @MaxLength(300)
  representativeBasis?: string;

  @IsString()
  version!: string;

  @Matches(/^[a-f0-9]{64}$/)
  noticeHash!: string;
}
