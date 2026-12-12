import { PreserveSeatOrder1795305600002 } from './migrations/1795305600002-preserve-seat-order';
import { EnablePgcrypto1795305600001 } from './migrations/1795305600001-enable-pgcrypto';
import { ConfigService } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';
import { Film } from '../films/entities/film.entity';
import { Hall } from '../halls/entities/hall.entity';
import { Showing } from '../showings/entities/showing.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingSeat } from '../bookings/entities/booking-seat.entity';
import { InitialSchema1795305600000 } from './migrations/1795305600000-initial-schema';

export function databaseOptions(config: ConfigService): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.getOrThrow<string>('DB_HOST'),
    port: config.getOrThrow<number>('DB_PORT'),
    username: config.getOrThrow<string>('DB_USERNAME'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_DATABASE'),
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    synchronize: false,
    migrationsRun: false,
    entities: [Film, Hall, Showing, Booking, BookingSeat],
    migrations: [InitialSchema1795305600000, EnablePgcrypto1795305600001, PreserveSeatOrder1795305600002],
  };
}
