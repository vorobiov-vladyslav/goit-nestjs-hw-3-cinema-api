import { ApiProperty } from '@nestjs/swagger';

export class FilmResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011', description: 'ObjectId фільму (24 hex)' })
  id: string;

  @ApiProperty({ example: 'Inception', description: 'Назва фільму' })
  title: string;

  @ApiProperty({ example: 148, description: 'Тривалість у хвилинах' })
  durationMinutes: number;

  @ApiProperty({ example: 2010, description: 'Рік випуску' })
  releaseYear: number;
}
