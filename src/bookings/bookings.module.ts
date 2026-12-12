import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Showing, ShowingSchema } from '../showings/schemas/showing.schema';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { ShowingsSeatMapController } from './showings-seat-map.controller';

@Module({
  imports: [MongooseModule.forFeature([{ name: Showing.name, schema: ShowingSchema }])],
  controllers: [BookingsController, ShowingsSeatMapController],
  providers: [BookingsService],
})
export class BookingsModule {}
