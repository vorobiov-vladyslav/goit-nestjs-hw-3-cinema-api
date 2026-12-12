import { ApiProperty } from '@nestjs/swagger';
import { SeatDto } from '../../common/dto/seat.dto';

export class HallResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439012', description: 'ObjectId залу (24 hex)' })
  id: string;

  @ApiProperty({ example: 'Червона зала', description: 'Назва залу' })
  name: string;

  @ApiProperty({ example: 3, description: 'Кількість рядів' })
  rows: number;

  @ApiProperty({ example: 5, description: 'Кількість місць у ряду' })
  seatsPerRow: number;
}

export class HallWithSeatsResponseDto extends HallResponseDto {
  @ApiProperty({
    type: [SeatDto],
    description: 'Перелік усіх місць залу: rows × seatsPerRow елементів',
  })
  seats: SeatDto[];
}
