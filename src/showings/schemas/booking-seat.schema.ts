import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false, versionKey: false })
export class BookingSeat {
  @Prop({ required: true, min: 1, validate: { validator: Number.isInteger, message: 'row must be an integer' } })
  row: number;

  @Prop({ required: true, min: 1, validate: { validator: Number.isInteger, message: 'seat must be an integer' } })
  seat: number;
}

export const BookingSeatSchema = SchemaFactory.createForClass(BookingSeat);
