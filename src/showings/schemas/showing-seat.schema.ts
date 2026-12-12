import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

@Schema({ _id: false, versionKey: false })
export class ShowingSeat {
  @Prop({ required: true, min: 1, validate: { validator: Number.isInteger, message: 'row must be an integer' } })
  row: number;

  @Prop({ required: true, min: 1, validate: { validator: Number.isInteger, message: 'seat must be an integer' } })
  seat: number;

  @Prop({ type: SchemaTypes.ObjectId, default: null })
  bookingId: Types.ObjectId | null;
}

export const ShowingSeatSchema = SchemaFactory.createForClass(ShowingSeat);
