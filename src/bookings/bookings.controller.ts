import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ParseObjectIdPipe } from '../common/object-id';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { BookingResponseDto } from './dto/booking-response.dto';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiTags('bookings')
@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('bookings')
  @ApiOperation({ summary: 'Масив усіх бронювань сервісу' })
  @ApiOkResponse({ type: BookingResponseDto, isArray: true })
  findAll(): Promise<BookingResponseDto[]> {
    return this.bookingsService.findAll();
  }

  @Post('showings/:id/bookings')
  @ApiOperation({ summary: 'Забронювати місця на сеанс' })
  @ApiCreatedResponse({ type: BookingResponseDto, description: 'Бронювання створено' })
  @ApiBadRequestResponse({ type: ErrorResponseDto,
    description:
      'id не ObjectId; порожній масив seats; некоректний елемент; повтор місця; місце поза межами залу',
  })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  @ApiConflictResponse({ type: ErrorResponseDto,
    description: 'Хоча б одне місце вже заброньоване; жодне місце зі списку не бронюється',
  })
  create(
    @Param('id', ParseObjectIdPipe) showingId: string,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookingsService.createForShowing(showingId, dto);
  }

  @Get('showings/:id/bookings')
  @ApiOperation({ summary: 'Бронювання конкретного сеансу' })
  @ApiOkResponse({ type: BookingResponseDto, isArray: true })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  findByShowing(@Param('id', ParseObjectIdPipe) showingId: string): Promise<BookingResponseDto[]> {
    return this.bookingsService.findByShowing(showingId);
  }

  @Delete('bookings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Скасувати бронювання (місця знову стають вільними)' })
  @ApiNoContentResponse({ description: 'Бронювання скасовано' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'id не є ObjectId формату 24 hex' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Бронювання з таким id немає' })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.bookingsService.remove(id);
  }
}
