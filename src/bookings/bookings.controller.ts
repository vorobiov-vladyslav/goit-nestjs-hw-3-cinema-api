import { ErrorResponseDto } from '../common/dto/error-response.dto';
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
      'Порожній масив seats, некоректний елемент, повтор місця в запиті або місце поза межами залу',
  })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  @ApiConflictResponse({ type: ErrorResponseDto,
    description: 'Хоча б одне місце вже заброньоване; жодне місце зі списку не бронюється',
  })
  create(@Param('id') showingId: string, @Body() dto: CreateBookingDto): Promise<BookingResponseDto> {
    return this.bookingsService.createForShowing(showingId, dto);
  }

  @Get('showings/:id/bookings')
  @ApiOperation({ summary: 'Бронювання конкретного сеансу' })
  @ApiOkResponse({ type: BookingResponseDto, isArray: true })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Сеансу з таким id немає' })
  findByShowing(@Param('id') showingId: string): Promise<BookingResponseDto[]> {
    return this.bookingsService.findByShowing(showingId);
  }

  @Delete('bookings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Скасувати бронювання (місця знову стають вільними)' })
  @ApiNoContentResponse({ description: 'Бронювання скасовано' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Бронювання з таким id немає' })
  remove(@Param('id') id: string): Promise<void> {
    return this.bookingsService.remove(id);
  }
}
