import { ApiProperty } from '@nestjs/swagger';
import { SeatDto } from '../../common/dto/seat.dto';

export class BookingResponseDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439014', description: 'ObjectId бронювання (24 hex)' })
  id: string;

  @ApiProperty({ example: '507f1f77bcf86cd799439013', description: 'ObjectId сеансу (24 hex)' })
  showingId: string;

  @ApiProperty({ type: [SeatDto], description: 'Заброньовані місця в порядку запиту' })
  seats: SeatDto[];

  @ApiProperty({
    example: 25000,
    description: 'Підсумкова ціна в копійках: ціна сеансу × кількість місць',
  })
  totalPrice: number;
}

export class SeatMapItemResponseDto {
  @ApiProperty({ example: 1, description: 'Номер ряду' })
  row: number;

  @ApiProperty({ example: 2, description: 'Номер місця' })
  seat: number;

  @ApiProperty({ example: true, description: 'Чи зайняте місце на цьому сеансі' })
  isBooked: boolean;
}

export interface ShowingSeatView {
  row: number;
  seat: number;
  isBooked: boolean;
}
