import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';
import { IsValidDateOnly } from '../../common/validators/is-valid-date-only.validator';

// Reject repeated parameters, whitespace, fractions and non-decimal representations.
const integerQuery = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;

export class GetShowingsQueryDto {
  @ApiPropertyOptional({ description: 'Залишити лише сеанси цього фільму (ObjectId)', example: '507f1f77bcf86cd799439011' })
  @IsOptional()
  @IsMongoId({ message: 'filmId must be a valid ObjectId (24 hexadecimal characters)' })
  filmId?: string;

  @ApiPropertyOptional({ description: 'Доба UTC у форматі YYYY-MM-DD', example: '2026-12-01' })
  @IsOptional()
  @IsValidDateOnly()
  date?: string;

  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1, maximum: Number.MAX_SAFE_INTEGER })
  @Transform(integerQuery)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  page = 1;

  @ApiPropertyOptional({ type: Number, default: 20, minimum: 1, maximum: 100 })
  @Transform(integerQuery)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc', description: 'Порядок startsAt; однаковий час — _id ASC' })
  @IsIn(['asc', 'desc'])
  sort: 'asc' | 'desc' = 'asc';
}
