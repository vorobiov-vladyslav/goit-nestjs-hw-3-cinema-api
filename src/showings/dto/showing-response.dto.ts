import { ApiProperty } from '@nestjs/swagger';

export class ShowingResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439013', description: 'ObjectId сеансу (24 hex)' })
  id: string;

  @ApiProperty({ example: 'Inception', description: 'Назва фільму' })
  filmTitle: string;

  @ApiProperty({ example: 'Червона зала', description: 'Назва залу' })
  hallName: string;

  @ApiProperty({ example: '2026-12-01T18:30:00.000Z', description: 'Дата й час початку (ISO 8601)' })
  startsAt: string;

  @ApiProperty({ example: 12500, description: 'Ціна квитка в копійках' })
  price: number;
}

export class CreatedShowingResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439013', description: 'ObjectId сеансу (24 hex)' })
  id: string;

  @ApiProperty({ example: '507f1f77bcf86cd799439011', description: 'ObjectId фільму (24 hex)' })
  filmId: string;

  @ApiProperty({ example: '507f1f77bcf86cd799439012', description: 'ObjectId залу (24 hex)' })
  hallId: string;

  @ApiProperty({ example: '2026-12-01T18:30:00.000Z', description: 'Дата й час початку (ISO 8601)' })
  startsAt: string;

  @ApiProperty({ example: 12500, description: 'Ціна квитка в копійках' })
  price: number;
}
