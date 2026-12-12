import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isValidObjectId } from '../common/object-id';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingResponseDto, ShowingSeatView } from './dto/booking-response.dto';
import { Showing } from '../showings/schemas/showing.schema';
import { ShowingBooking } from '../showings/schemas/showing-booking.schema';

@Injectable()
export class BookingsService {
  constructor(@InjectModel(Showing.name) private readonly showingModel: Model<Showing>) {}

  async findAll(): Promise<BookingResponseDto[]> {
    const showings = await this.showingModel
      .find({ 'bookings.0': { $exists: true } })
      .select('+bookings')
      .lean<any[]>()
      .exec();

    const entries = showings.flatMap((showing) =>
      (showing.bookings ?? []).map((booking: ShowingBooking) => ({
        showingId: showing._id.toString(),
        booking,
      })),
    );

    entries.sort(
      (a, b) =>
        new Date(a.booking.createdAt).getTime() - new Date(b.booking.createdAt).getTime() ||
        a.booking._id.toString().localeCompare(b.booking._id.toString()),
    );

    return entries.map(({ showingId, booking }) => this.toResponse(showingId, booking));
  }

  async createForShowing(showingId: string, dto: CreateBookingDto): Promise<BookingResponseDto> {
    if (!isValidObjectId(showingId)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }

    const showing = await this.showingModel
      .findById(showingId)
      .select('price +seats')
      .lean<any>()
      .exec();
    if (!showing) throw new NotFoundException(`Showing with id "${showingId}" not found`);

    const allowed = new Set<string>(
      (showing.seats ?? []).map((seat: { row: number; seat: number }) => `${seat.row}:${seat.seat}`),
    );
    for (const seat of dto.seats) {
      if (!allowed.has(`${seat.row}:${seat.seat}`)) {
        throw new BadRequestException(
          `Seat row ${seat.row}, seat ${seat.seat} is outside of the hall bounds for this showing`,
        );
      }
    }

    const totalPrice = showing.price * dto.seats.length;
    if (!Number.isSafeInteger(totalPrice) || totalPrice > 2147483647) {
      throw new BadRequestException('Total price exceeds the supported range');
    }

    const bookingId = new Types.ObjectId();
    const bookingSeats = dto.seats.map(({ row, seat }) => ({ row, seat }));
    const filter: any = {
      _id: showing._id,
      $and: dto.seats.map(({ row, seat }) => ({
        seats: { $elemMatch: { row, seat, bookingId: null } },
      })),
    };
    const update: any = {
      $set: { 'seats.$[target].bookingId': bookingId },
      $push: {
        bookings: {
          _id: bookingId,
          seats: bookingSeats,
          totalPrice,
          createdAt: new Date(),
        },
      },
    };
    const options: any = {
      arrayFilters: [
        {
          $or: dto.seats.map(({ row, seat }) => ({
            'target.row': row,
            'target.seat': seat,
          })),
        },
      ],
    };

    const result = await this.showingModel.updateOne(filter, update, options).exec();
    if (result.matchedCount === 0) {
      throw new ConflictException('One or more seats are already booked for this showing');
    }

    return {
      id: bookingId.toString(),
      showingId,
      seats: bookingSeats,
      totalPrice,
    };
  }

  async findByShowing(showingId: string): Promise<BookingResponseDto[]> {
    if (!isValidObjectId(showingId)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }

    const showing = await this.showingModel
      .findById(showingId)
      .select('+bookings')
      .lean<any>()
      .exec();
    if (!showing) throw new NotFoundException(`Showing with id "${showingId}" not found`);

    const bookings = (showing.bookings ?? []) as ShowingBooking[];
    return bookings
      .slice()
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
          a._id.toString().localeCompare(b._id.toString()),
      )
      .map((booking) => this.toResponse(showingId, booking));
  }

  async getSeatMap(showingId: string): Promise<ShowingSeatView[]> {
    if (!isValidObjectId(showingId)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }

    const showing = await this.showingModel.findById(showingId).select('+seats').lean<any>().exec();
    if (!showing) throw new NotFoundException(`Showing with id "${showingId}" not found`);

    return (showing.seats ?? []).map((seat: { row: number; seat: number; bookingId: unknown }) => ({
      row: seat.row,
      seat: seat.seat,
      isBooked: seat.bookingId !== null && seat.bookingId !== undefined,
    }));
  }

  async remove(id: string): Promise<void> {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('id must be a valid ObjectId (24 hexadecimal characters)');
    }

    const bookingId = new Types.ObjectId(id);
    const result = await this.showingModel
      .updateOne(
        { 'bookings._id': bookingId },
        {
          $set: { 'seats.$[target].bookingId': null },
          $pull: { bookings: { _id: bookingId } },
        },
        { arrayFilters: [{ 'target.bookingId': bookingId }] },
      )
      .exec();

    if (result.matchedCount === 0) {
      throw new NotFoundException(`Booking with id "${id}" not found`);
    }
  }

  private toResponse(showingId: string, booking: ShowingBooking): BookingResponseDto {
    return {
      id: booking._id.toString(),
      showingId,
      totalPrice: booking.totalPrice,
      seats: booking.seats.map(({ row, seat }) => ({ row, seat })),
    };
  }
}
