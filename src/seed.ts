import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AppModule } from './app.module';
import { Film } from './films/schemas/film.schema';
import { Hall } from './halls/schemas/hall.schema';
import { Showing } from './showings/schemas/showing.schema';

const FILM_IDS = ['100000000000000000000001', '100000000000000000000002'];
const HALL_IDS = ['200000000000000000000001', '200000000000000000000002'];
const SHOWING_IDS = [
  '300000000000000000000001',
  '300000000000000000000002',
  '300000000000000000000003',
  '300000000000000000000004',
];
const BOOKING_ID = '400000000000000000000001';

function buildSeats(hall: { rows: number; seatsPerRow: number }) {
  const seats: Array<{ row: number; seat: number; bookingId: null }> = [];
  for (let row = 1; row <= hall.rows; row += 1) {
    for (let seat = 1; seat <= hall.seatsPerRow; seat += 1) {
      seats.push({ row, seat, bookingId: null });
    }
  }
  return seats;
}

export async function seed(context: INestApplicationContext): Promise<void> {
  const filmModel = context.get<Model<Film>>(getModelToken(Film.name));
  const hallModel = context.get<Model<Hall>>(getModelToken(Hall.name));
  const showingModel = context.get<Model<Showing>>(getModelToken(Showing.name));

  // Create the indexes explicitly so the unique hall-name guarantee exists before seeding.
  await Promise.all([filmModel.syncIndexes(), hallModel.syncIndexes(), showingModel.syncIndexes()]);

  const films = [
    {
      _id: new Types.ObjectId(FILM_IDS[0]),
      title: 'Inception',
      durationMinutes: 148,
      releaseYear: 2010,
    },
    {
      _id: new Types.ObjectId(FILM_IDS[1]),
      title: 'Interstellar',
      durationMinutes: 169,
      releaseYear: 2014,
    },
  ];
  const halls = [
    {
      _id: new Types.ObjectId(HALL_IDS[0]),
      name: 'Seed: Red hall',
      rows: 3,
      seatsPerRow: 5,
    },
    {
      _id: new Types.ObjectId(HALL_IDS[1]),
      name: 'Seed: Blue hall',
      rows: 4,
      seatsPerRow: 6,
    },
  ];

  for (const film of films) {
    await filmModel.updateOne({ _id: film._id }, { $setOnInsert: film }, { upsert: true }).exec();
  }
  for (const hall of halls) {
    await hallModel.updateOne({ _id: hall._id }, { $setOnInsert: hall }, { upsert: true }).exec();
  }

  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  tomorrow.setUTCHours(18, 0, 0, 0);

  for (let i = 0; i < SHOWING_IDS.length; i += 1) {
    const hall = halls[i % halls.length];
    await showingModel
      .updateOne(
        { _id: new Types.ObjectId(SHOWING_IDS[i]) },
        {
          $setOnInsert: {
            film: films[i % films.length]._id,
            hall: hall._id,
            startsAt: new Date(tomorrow.getTime() + i * 86400000),
            price: 12500 + i * 1000,
            seats: buildSeats(hall),
            bookings: [],
          },
        },
        { upsert: true },
      )
      .exec();
  }

  const bookingId = new Types.ObjectId(BOOKING_ID);
  const showingId = new Types.ObjectId(SHOWING_IDS[0]);
  const bookingSeats = [
    { row: 1, seat: 1 },
    { row: 1, seat: 2 },
  ];
  const alreadySeeded = await showingModel.exists({ _id: showingId, 'bookings._id': bookingId });
  if (!alreadySeeded) {
    const freeSeats = bookingSeats.map(({ row, seat }) => ({
      seats: { $elemMatch: { row, seat, bookingId: null } },
    }));
    const result = await showingModel
      .updateOne(
        {
          _id: showingId,
          'bookings._id': { $ne: bookingId },
          $and: freeSeats,
        },
        {
          $set: { 'seats.$[target].bookingId': bookingId },
          $push: {
            bookings: {
              _id: bookingId,
              seats: bookingSeats,
              totalPrice: 25000,
              createdAt: new Date(),
            },
          },
        },
        {
          arrayFilters: [
            {
              $or: bookingSeats.map(({ row, seat }) => ({
                'target.row': row,
                'target.seat': seat,
              })),
            },
          ],
        },
      )
      .exec();

    if (result.matchedCount === 0) {
      console.warn('Seed booking skipped: its seats are not free.');
    }
  }
}

async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(AppModule);
  try {
    await seed(context);
    console.log('Seed complete: 2 films, 2 halls, 4 showings, 1 booking (idempotent on rerun).');
  } finally {
    await context.close();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Seed failed');
    process.exitCode = 1;
  });
}
