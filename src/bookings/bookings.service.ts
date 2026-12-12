import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { isDatabaseError } from '../common/database-error';
import { HallsService } from '../halls/halls.service';
import { ShowingsService } from '../showings/showings.service';
import { Showing } from '../showings/entities/showing.entity';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingResponseDto } from './dto/booking-response.dto';
import { Booking, ShowingSeatView } from './entities/booking.entity';
import { BookingSeat } from './entities/booking-seat.entity';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(BookingSeat) private readonly seats: Repository<BookingSeat>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly showingsService: ShowingsService,
    private readonly hallsService: HallsService,
  ) {}

  async findAll(): Promise<BookingResponseDto[]> {
    const bookings = await this.bookings.find({
      relations: { seats: true },
      order: { createdAt: 'ASC', id: 'ASC', seats: { position: 'ASC' } },
    });
    return bookings.map((booking) => this.toResponse(booking));
  }

  async createForShowing(showingId: string, dto: CreateBookingDto): Promise<BookingResponseDto> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const showing = isUUID(showingId)
          ? await manager.findOne(Showing, { where: { id: showingId }, relations: { hall: true } })
          : null;
        if (!showing) throw new NotFoundException(`Showing with id "${showingId}" not found`);
        const hall = showing.hall;

        for (const seat of dto.seats) {
          if (seat.row > hall.rows || seat.seat > hall.seatsPerRow) {
            throw new BadRequestException(`Seat row ${seat.row}, seat ${seat.seat} is outside of the hall bounds (rows: ${hall.rows}, seatsPerRow: ${hall.seatsPerRow})`);
          }
        }
        const totalPrice = showing.price * dto.seats.length;
        if (totalPrice > 2147483647) throw new BadRequestException('Total price exceeds the supported range');

        const booking = await manager.save(Booking, manager.create(Booking, { showingId, totalPrice }));
        // Keep request order for responses independently of the consistent insertion order.
        const sortedSeats = dto.seats.map((seat, position) => ({ ...seat, position }))
          .sort((a, b) => a.row - b.row || a.seat - b.seat);
        await manager.save(BookingSeat, sortedSeats.map(({ row, seat, position }) =>
          manager.create(BookingSeat, { bookingId: booking.id, showingId, row, seat, position }),
        ));
        return { id: booking.id, showingId, totalPrice, seats: dto.seats.map(({ row, seat }) => ({ row, seat })) };
      });
    } catch (error) {
      // Catch outside the callback: TypeORM must roll back the entire transaction first.
      if (isDatabaseError(error, '23505', 'uq_booking_seats_showing_row_seat')) {
        throw new ConflictException('One or more seats are already booked for this showing');
      }
      throw error;
    }
  }

  async findByShowing(showingId: string): Promise<BookingResponseDto[]> {
    await this.showingsService.findEntity(showingId);
    const bookings = await this.bookings.find({
      where: { showingId },
      relations: { seats: true },
      order: { createdAt: 'ASC', id: 'ASC', seats: { position: 'ASC' } },
    });
    return bookings.map((booking) => this.toResponse(booking));
  }

  async getSeatMap(showingId: string): Promise<ShowingSeatView[]> {
    const showing = await this.showingsService.findEntity(showingId);
    const booked = await this.seats.find({ where: { showingId }, select: { row: true, seat: true } });
    const occupied = new Set(booked.map(({ row, seat }) => `${row}:${seat}`));
    return this.hallsService.getSeats(showing.hall)
      .map(({ row, seat }) => ({ row, seat, isBooked: occupied.has(`${row}:${seat}`) }));
  }

  async remove(id: string): Promise<void> {
    if (!isUUID(id)) throw new NotFoundException(`Booking with id "${id}" not found`);
    const result = await this.bookings.delete(id);
    if (!result.affected) throw new NotFoundException(`Booking with id "${id}" not found`);
  }

  private toResponse(booking: Booking): BookingResponseDto {
    return {
      id: booking.id,
      showingId: booking.showingId,
      totalPrice: booking.totalPrice,
      seats: booking.seats.map(({ row, seat }) => ({ row, seat })),
    };
  }
}
