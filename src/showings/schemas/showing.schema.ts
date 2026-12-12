import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { Film } from '../../films/schemas/film.schema';
import { Hall } from '../../halls/schemas/hall.schema';
import { ShowingBooking, ShowingBookingSchema } from './showing-booking.schema';
import { ShowingSeat, ShowingSeatSchema } from './showing-seat.schema';

export type ShowingDocument = HydratedDocument<Showing>;

@Schema({ collection: 'showings', versionKey: false })
export class Showing {
  @Prop({ type: SchemaTypes.ObjectId, ref: Film.name, required: true })
  film: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: Hall.name, required: true })
  hall: Types.ObjectId;

  @Prop({ required: true })
  startsAt: Date;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'price must be an integer' },
  })
  price: number;

  @Prop({ type: [ShowingSeatSchema], default: [], select: false })
  seats: ShowingSeat[];

  @Prop({ type: [ShowingBookingSchema], default: [], select: false })
  bookings: ShowingBooking[];
}

export const ShowingSchema = SchemaFactory.createForClass(Showing);

ShowingSchema.index({ startsAt: 1, _id: 1 });
ShowingSchema.index({ film: 1, startsAt: 1, _id: 1 });
