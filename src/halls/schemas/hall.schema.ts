import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type HallDocument = HydratedDocument<Hall>;

export interface HallSeat {
  row: number;
  seat: number;
}

@Schema({ collection: 'halls', versionKey: false })
export class Hall {
  @Prop({ required: true, unique: true })
  name: string;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'rows must be an integer' },
  })
  rows: number;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'seatsPerRow must be an integer' },
  })
  seatsPerRow: number;
}

export const HallSchema = SchemaFactory.createForClass(Hall);
