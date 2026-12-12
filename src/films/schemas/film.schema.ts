import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FilmDocument = HydratedDocument<Film>;

@Schema({ collection: 'films', versionKey: false })
export class Film {
  @Prop({ required: true })
  title: string;

  @Prop({
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'durationMinutes must be an integer' },
  })
  durationMinutes: number;

  @Prop({
    required: true,
    min: 1888,
    validate: { validator: Number.isInteger, message: 'releaseYear must be an integer' },
  })
  releaseYear: number;
}

export const FilmSchema = SchemaFactory.createForClass(Film);
