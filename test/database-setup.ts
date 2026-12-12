import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { validateEnvironment } from '../src/config/environment';
import { databaseOptions } from '../src/database/options';

export async function cleanTestDatabase(): Promise<void> {
  const config = validateEnvironment(process.env);
  if (config.NODE_ENV !== 'test' || !config.DB_DATABASE.endsWith('_test') ||
    !['127.0.0.1', 'localhost'].includes(config.DB_HOST)) {
    throw new Error('Tests require NODE_ENV=test, a loopback DB_HOST and a dedicated DB_DATABASE ending in _test');
  }
  const source = await new DataSource(databaseOptions(new ConfigService(config))).initialize();
  try {
    await source.query('TRUNCATE booking_seats, bookings, showings, halls, films');
  } finally {
    await source.destroy();
  }
}
