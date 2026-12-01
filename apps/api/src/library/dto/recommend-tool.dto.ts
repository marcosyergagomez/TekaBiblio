import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RecommendToolDto {
  @IsString()
  @MaxLength(40)
  genre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  query?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;

  @IsOptional()
  @IsBoolean()
  availableOnly?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  limit?: number;
}

export class FindToolDto {
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  title!: string;
}

export class PriceToolDto {
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  title!: string;
}
