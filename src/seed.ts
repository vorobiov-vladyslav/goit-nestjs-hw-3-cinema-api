import { DataSource } from 'typeorm';
import dataSource from './database/data-source';
import { Film } from './films/entities/film.entity';
import { Hall } from './halls/entities/hall.entity';
import { Showing } from './showings/entities/showing.entity';
import { Booking } from './bookings/entities/booking.entity';
import { BookingSeat } from './bookings/entities/booking-seat.entity';

export async function seed(source: DataSource): Promise<void> {
  await source.transaction(async (manager) => {
    const films = [
      { id: '10000000-0000-4000-8000-000000000001', title: 'Inception', durationMinutes: 148, releaseYear: 2010 },
      { id: '10000000-0000-4000-8000-000000000002', title: 'Interstellar', durationMinutes: 169, releaseYear: 2014 },
    ];
    const halls = [
      { id: '20000000-0000-4000-8000-000000000001', name: 'Seed: Red hall', rows: 3, seatsPerRow: 5 },
      { id: '20000000-0000-4000-8000-000000000002', name: 'Seed: Blue hall', rows: 4, seatsPerRow: 6 },
    ];
    for (const film of films) {
      if (!(await manager.existsBy(Film, { id: film.id }))) await manager.insert(Film, film);
    }
    for (const hall of halls) {
      if (!(await manager.existsBy(Hall, { id: hall.id }))) await manager.insert(Hall, hall);
    }
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(18, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const id = `30000000-0000-4000-8000-00000000000${i + 1}`;
      if (!(await manager.existsBy(Showing, { id }))) {
        await manager.insert(Showing, {
          id, filmId: films[i % 2].id, hallId: halls[i % 2].id,
          startsAt: new Date(tomorrow.getTime() + i * 86400000), price: 12500 + i * 1000,
        });
      }
    }
    const bookingId = '40000000-0000-4000-8000-000000000001';
    const showingId = '30000000-0000-4000-8000-000000000001';
    if (!(await manager.existsBy(Booking, { id: bookingId }))) {
      await manager.insert(Booking, { id: bookingId, showingId, totalPrice: 25000 });
      await manager.insert(BookingSeat, [1, 2].map((seat, position) => ({ bookingId, showingId, row: 1, seat, position })));
    }
  });
}

async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    await seed(dataSource);
    console.log('Seed complete: 2 films, 2 halls, 4 showings, 1 booking (no duplicates on rerun).');
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Seed failed');
    process.exitCode = 1;
  });
}
