import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ParseObjectIdPipe } from '../common/object-id';
import { Controller, Get, Param } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { SeatMapItemResponseDto, ShowingSeatView } from './dto/booking-response.dto';

@ApiTags('showings')
@Controller('showings')
export class ShowingsSeatMapController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get(':id/seats')
  @ApiOperation({ summary: 'Схема місць залу з ознакою зайнятості на цьому сеансі' })
  @ApiOkResponse({ type: SeatMapItemResponseDto, isArray: true })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  getSeatMap(@Param('id', ParseObjectIdPipe) showingId: string): Promise<ShowingSeatView[]> {
    return this.bookingsService.getSeatMap(showingId);
  }
}
