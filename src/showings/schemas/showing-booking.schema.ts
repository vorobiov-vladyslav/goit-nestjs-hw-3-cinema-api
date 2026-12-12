import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import { BookingSeat, BookingSeatSchema } from './booking-seat.schema';

@Schema({ _id: false, versionKey: false })
export class ShowingBooking {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  _id: Types.ObjectId;

  @Prop({ type: [BookingSeatSchema], default: [] })
  seats: BookingSeat[];

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'totalPrice must be an integer' },
  })
  totalPrice: number;

  @Prop({ required: true, default: Date.now })
  createdAt: Date;
}

export const ShowingBookingSchema = SchemaFactory.createForClass(ShowingBooking);
