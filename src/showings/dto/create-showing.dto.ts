import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsInt, IsMongoId, Min } from 'class-validator';
import { IsNotInPast } from '../../common/validators/is-not-in-past.validator';

export class CreateShowingDto {
  @ApiProperty({
    example: '507f1f77bcf86cd799439011',
    description: 'ObjectId фільму (24 hex)',
  })
  @IsMongoId({ message: 'filmId must be a valid ObjectId (24 hexadecimal characters)' })
  filmId: string;

  @ApiProperty({
    example: '507f1f77bcf86cd799439012',
    description: 'ObjectId залу (24 hex)',
  })
  @IsMongoId({ message: 'hallId must be a valid ObjectId (24 hexadecimal characters)' })
  hallId: string;

  @ApiProperty({
    example: '2026-12-01T18:30:00.000Z',
    description: 'Дата й час початку у форматі ISO 8601; момент не може бути в минулому',
  })
  @IsISO8601(
    { strict: true, strictSeparator: true },
    { message: 'startsAt must be a valid ISO 8601 date-time string' },
  )
  @IsNotInPast()
  startsAt: string;

  @ApiProperty({
    example: 12500,
    description: 'Ціна одного квитка в копійках (ціле додатне число)',
  })
  @IsInt({ message: 'price must be an integer' })
  @Min(1, { message: 'price must be a positive integer' })
  price: number;
}
