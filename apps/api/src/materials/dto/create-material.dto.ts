import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { BookGenre } from '../../library/book-genre';
import { MaterialType } from '../../loans/loan-policies';

export class CreateMaterialDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsEnum(BookGenre)
  genre?: BookGenre;

  @IsEnum(MaterialType)
  materialType!: MaterialType;

  @IsDateString()
  releaseDate!: string;

  @IsString()
  homeBranchId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice!: number;
}
