import { cleanTestDatabase } from './database-setup';
import { DataSource } from 'typeorm';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { seed } from '../src/seed';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Cinema API (e2e)', () => {
  let app: INestApplication;
  let http: any;
  let dateNowSpy: jest.SpyInstance<number, []> | undefined;

  let showingsUtcDay: string;
  let showingStartsAt: (hour: number) => string;

  const FIXED_NOW = process.env.FIXED_NOW;
  const uuidUnknown = '00000000-0000-4000-8000-000000000000';

  const futureIso = (hoursFromNow: number): string =>
    new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();

  let filmId: string;
  let hallId: string;
  let showingId: string;
  let showingLaterId: string;
  let bookingId: string;

  beforeAll(async () => {
    await cleanTestDatabase();
    if (FIXED_NOW) {
      const fixedTimestamp = Date.parse(FIXED_NOW);
      if (Number.isNaN(fixedTimestamp)) {
        throw new Error(`FIXED_NOW is not a valid ISO date: ${FIXED_NOW}`);
      }
      dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(fixedTimestamp);
    }

    const targetDay = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    showingsUtcDay = targetDay.toISOString().slice(0, 10);
    showingStartsAt = (hour: number): string =>
      `${showingsUtcDay}T${String(hour).padStart(2, '0')}:00:00.000Z`;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
    dateNowSpy?.mockRestore();
  });

  describe('films', () => {
    it('POST /films creates a film with UUID and returns 201', async () => {
      const response = await request(http)
        .post('/films')
        .send({ title: 'Inception', durationMinutes: 148, releaseYear: 2010 })
        .expect(201);

      expect(response.body).toMatchObject({
        title: 'Inception',
        durationMinutes: 148,
        releaseYear: 2010,
      });
      expect(response.body.id).toMatch(/^[0-9a-f-]{36}$/);
      filmId = response.body.id;
    });

    it('POST /films rejects missing field, wrong type and non-positive duration (400)', async () => {
      await request(http)
        .post('/films')
        .send({ title: 'No duration', releaseYear: 2020 })
        .expect(400);

      await request(http)
        .post('/films')
        .send({ title: 'Wrong type', durationMinutes: '148', releaseYear: 2020 })
        .expect(400);

      await request(http)
        .post('/films')
        .send({ title: 'Negative', durationMinutes: -5, releaseYear: 2020 })
        .expect(400);
    });

    it('POST /films strips fields that are not in the DTO (whitelist)', async () => {
      const response = await request(http)
        .post('/films')
        .send({ title: 'Whitelist', durationMinutes: 90, releaseYear: 2001, hacker: 'x' })
        .expect(201);

      expect(response.body.hacker).toBeUndefined();
    });

    it('GET /films returns an array with the created film', async () => {
      const response = await request(http).get('/films').expect(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.some((film: { id: string }) => film.id === filmId)).toBe(true);
    });

    it('GET /films/:id returns the film, unknown id -> 404', async () => {
      const response = await request(http).get(`/films/${filmId}`).expect(200);
      expect(response.body.id).toBe(filmId);

      await request(http).get(`/films/${uuidUnknown}`).expect(404);
    });

    it('PATCH /films/:id updates only provided fields, validates types and 404', async () => {
      const response = await request(http)
        .patch(`/films/${filmId}`)
        .send({ durationMinutes: 150 })
        .expect(200);

      expect(response.body.durationMinutes).toBe(150);
      expect(response.body.title).toBe('Inception');

      await request(http).patch(`/films/${filmId}`).send({ title: 42 }).expect(400);
      await request(http).patch(`/films/${uuidUnknown}`).send({ title: 'Ghost' }).expect(404);
    });

    it('PATCH /films/:id rejects explicit nulls but still allows omitted fields (400)', async () => {
      await request(http).patch(`/films/${filmId}`).send({ title: null }).expect(400);
      await request(http).patch(`/films/${filmId}`).send({ durationMinutes: null }).expect(400);
      await request(http).patch(`/films/${filmId}`).send({ releaseYear: null }).expect(400);

      const response = await request(http).patch(`/films/${filmId}`).send({}).expect(200);
      expect(response.body).toMatchObject({
        id: filmId,
        title: 'Inception',
        durationMinutes: 150,
        releaseYear: 2010,
      });
    });
  });

  describe('halls', () => {
    it('POST /halls creates a 3x5 hall', async () => {
      const response = await request(http)
        .post('/halls')
        .send({ name: 'Червона зала', rows: 3, seatsPerRow: 5 })
        .expect(201);

      expect(response.body).toMatchObject({ name: 'Червона зала', rows: 3, seatsPerRow: 5 });
      hallId = response.body.id;
    });

    it('POST /halls rejects duplicate name (409) and invalid numbers (400)', async () => {
      await request(http)
        .post('/halls')
        .send({ name: 'Червона зала', rows: 2, seatsPerRow: 2 })
        .expect(409);

      await request(http).post('/halls').send({ name: 'Zero', rows: 0, seatsPerRow: 5 }).expect(400);
    });

    it('GET /halls returns the created hall, GET /halls/:id returns 15 seats', async () => {
      const list = await request(http).get('/halls').expect(200);
      expect(list.body.some((hall: { id: string }) => hall.id === hallId)).toBe(true);

      const response = await request(http).get(`/halls/${hallId}`).expect(200);
      expect(response.body.seats).toHaveLength(15);
      expect(response.body.seats[0]).toEqual({ row: 1, seat: 1 });
      expect(response.body.seats[14]).toEqual({ row: 3, seat: 5 });
    });

    it('GET /halls/:id unknown -> 404', async () => {
      await request(http).get(`/halls/${uuidUnknown}`).expect(404);
    });
  });

  describe('showings', () => {
    it('POST /showings validates film, hall, date format, past dates and price (400)', async () => {
      await request(http)
        .post('/showings')
        .send({ filmId: uuidUnknown, hallId, startsAt: futureIso(48), price: 12500 })
        .expect(400);

      await request(http)
        .post('/showings')
        .send({ filmId, hallId: uuidUnknown, startsAt: futureIso(48), price: 12500 })
        .expect(400);

      await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: '01.06.2027 18:30', price: 12500 })
        .expect(400);

      await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: '2020-01-01T10:00:00.000Z', price: 12500 })
        .expect(400);

      await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: futureIso(48), price: 12.5 })
        .expect(400);
    });

    it('POST /showings creates two showings on the same fixed UTC date (201)', async () => {
      const first = await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: showingStartsAt(10), price: 12500 })
        .expect(201);

      const later = await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: showingStartsAt(14), price: 15000 })
        .expect(201);

      expect(first.body.id).toBeDefined();
      expect(later.body.id).toBeDefined();
      showingId = first.body.id;
      showingLaterId = later.body.id;

      expect(showingStartsAt(10).slice(0, 10)).toBe(showingStartsAt(14).slice(0, 10));
      expect(showingStartsAt(10).slice(0, 10)).toBe(showingsUtcDay);
    });

    it('GET /showings returns names instead of ids and is sorted by startsAt', async () => {
      const response = await request(http).get('/showings').expect(200);

      expect(Array.isArray(response.body.items)).toBe(true);
      expect(response.body.items.length).toBeGreaterThanOrEqual(2);
      expect(response.body.items[0]).toMatchObject({
        filmTitle: 'Inception',
        hallName: 'Червона зала',
      });

      const timestamps = response.body.items.map((item: { startsAt: string }) => item.startsAt);
      expect(timestamps).toEqual([...timestamps].sort());
    });

    it('GET /showings filters by filmId and by date, invalid date -> 400', async () => {
      const byFilm = await request(http).get(`/showings?filmId=${filmId}`).expect(200);
      expect(byFilm.body.items.length).toBeGreaterThanOrEqual(2);

      const byDate = await request(http).get(`/showings?date=${showingsUtcDay}`).expect(200);
      expect(byDate.body.items.length).toBeGreaterThanOrEqual(2);
      expect(
        byDate.body.items.every((item: { startsAt: string }) => item.startsAt.startsWith(showingsUtcDay)),
      ).toBe(true);

      await request(http).get('/showings?date=01.06.2027').expect(400);
      await request(http).get('/showings?date=2027-02-31').expect(400);
    });

    it('GET /showings/:id returns one showing with names, unknown -> 404', async () => {
      const response = await request(http).get(`/showings/${showingId}`).expect(200);
      expect(response.body).toMatchObject({
        id: showingId,
        filmTitle: 'Inception',
        hallName: 'Червона зала',
        price: 12500,
      });

      await request(http).get(`/showings/${uuidUnknown}`).expect(404);
    });

    it('GET /showings/:id/seats returns the hall seat map (all free)', async () => {
      const response = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      expect(response.body).toHaveLength(15);
      expect(response.body.every((seat: { isBooked: boolean }) => seat.isBooked === false)).toBe(true);

      await request(http).get(`/showings/${uuidUnknown}/seats`).expect(404);
    });
  });

  describe('bookings', () => {
    it('POST /showings/:id/bookings books seats and computes totalPrice', async () => {
      const response = await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 2 }, { row: 1, seat: 3 }] })
        .expect(201);

      expect(response.body.id).toBeDefined();
      expect(response.body.totalPrice).toBe(25000);
      expect(response.body.seats).toEqual([
        { row: 1, seat: 2 },
        { row: 1, seat: 3 },
      ]);
      bookingId = response.body.id;
    });

    it('GET /bookings and GET /showings/:id/bookings return the booking', async () => {
      const all = await request(http).get('/bookings').expect(200);
      expect(all.body.some((item: { id: string }) => item.id === bookingId)).toBe(true);

      const byShowing = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      expect(byShowing.body).toHaveLength(1);
      expect(byShowing.body[0].id).toBe(bookingId);
    });

    it('seat map marks exactly the booked seats', async () => {
      const response = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      const booked = response.body
        .filter((seat: { isBooked: boolean }) => seat.isBooked)
        .map((seat: { row: number; seat: number }) => `${seat.row}:${seat.seat}`)
        .sort();

      expect(booked).toEqual(['1:2', '1:3']);
    });

    it('occupied seat -> 409 and no partial write', async () => {
      await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 2 }, { row: 2, seat: 1 }] })
        .expect(409);

      const bookings = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      expect(bookings.body).toHaveLength(1);

      const seats = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      const seat = seats.body.find((item: { row: number; seat: number }) => item.row === 2 && item.seat === 1);
      expect(seat.isBooked).toBe(false);
    });

    it('invalid booking payloads -> 400, unknown showing -> 404', async () => {
      await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 2, seat: 2 }, { row: 2, seat: 2 }] })
        .expect(400);

      await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 4, seat: 1 }] })
        .expect(400);

      await request(http).post(`/showings/${showingId}/bookings`).send({ seats: [] }).expect(400);

      await request(http)
        .post(`/showings/${uuidUnknown}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(404);

      await request(http).get(`/showings/${uuidUnknown}/bookings`).expect(404);
    });

    it('rejects invalid seat entries: nested arrays, empty objects, missing row/seat, bad numbers', async () => {
      const before = await request(http).get('/bookings').expect(200);

      const invalidSeatPayloads: unknown[][] = [
        [[]],
        [{}],
        [{ seat: 1 }],
        [{ row: 1 }],
        [{ row: 0, seat: 1 }],
        [{ row: 1, seat: -1 }],
        [{ row: '1', seat: 2 }],
        [{ row: 1.5, seat: 2 }],
        [null],
      ];

      for (const seats of invalidSeatPayloads) {
        await request(http).post(`/showings/${showingId}/bookings`).send({ seats }).expect(400);
      }

      const after = await request(http).get('/bookings').expect(200);
      expect(after.body).toHaveLength(before.body.length);
      expect(after.body).toHaveLength(1);
    });

    it('DELETE /bookings/:id cancels the booking and frees seats (204)', async () => {
      await request(http).delete(`/bookings/${bookingId}`).expect(204);
      await request(http).delete(`/bookings/${uuidUnknown}`).expect(404);

      const seats = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      expect(seats.body.every((seat: { isBooked: boolean }) => seat.isBooked === false)).toBe(true);

      const bookings = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      expect(bookings.body).toEqual([]);
    });
  });

  describe('deleting films and halls', () => {
    it('referenced film/hall cannot be deleted (409)', async () => {
      await request(http).delete(`/films/${filmId}`).expect(409);
      await request(http).delete(`/halls/${hallId}`).expect(409);
    });

    it('unknown film/hall -> 404', async () => {
      await request(http).delete(`/films/${uuidUnknown}`).expect(404);
      await request(http).delete(`/halls/${uuidUnknown}`).expect(404);
    });

    it('unreferenced film and hall can be deleted (204)', async () => {
      const film = await request(http)
        .post('/films')
        .send({ title: 'Temp', durationMinutes: 80, releaseYear: 2024 })
        .expect(201);
      await request(http).delete(`/films/${film.body.id}`).expect(204);

      const hall = await request(http)
        .post('/halls')
        .send({ name: 'Temp hall', rows: 1, seatsPerRow: 1 })
        .expect(201);
      await request(http).delete(`/halls/${hall.body.id}`).expect(204);
    });

    it('second showing of the same film still keeps the film referenced', async () => {
      const response = await request(http).get('/showings').expect(200);
      const ids = response.body.items.map((item: { id: string }) => item.id);
      expect(ids).toEqual(expect.arrayContaining([showingId, showingLaterId]));
    });
  });

  describe('PostgreSQL guarantees', () => {
    it.each(['page=0', 'page=-1', 'page=1.5', 'page=no', 'page=', 'page=1&page=2',
      'limit=0', 'limit=101', 'limit=2.5', 'limit=no', 'sort=ASC', 'sort=other'])(
      'rejects invalid pagination: %s with the global error shape', async (query) => {
        const response = await request(http).get('/showings?' + query).expect(400);
        expect(response.body).toEqual({
          statusCode: 400, message: expect.any(Array), path: '/showings?' + query,
        });
      },
    );

    it('uses database filtering, page totals and a stable id tiebreaker in both directions', async () => {
      const startsAt = showingStartsAt(10);
      const tied = await request(http).post('/showings').send({ filmId, hallId, startsAt, price: 100 }).expect(201);
      const nextDay = await request(http).post('/showings').send({ filmId, hallId, startsAt: futureIso(24 * 6), price: 100 }).expect(201);
      const otherFilm = await request(http).post('/films').send({ title: 'Other', durationMinutes: 80, releaseYear: 2020 }).expect(201);
      await request(http).post('/showings').send({ filmId: otherFilm.body.id, hallId, startsAt, price: 100 }).expect(201);

      const filter = `filmId=${filmId}&date=${showingsUtcDay}`;
      const all = await request(http).get('/showings?' + filter).expect(200);
      const tiedIds = [showingId, tied.body.id].sort();
      expect(all.body).toMatchObject({ total: 3, page: 1, limit: 20 });
      expect(all.body.items.map((item: { id: string }) => item.id)).toEqual([...tiedIds, showingLaterId]);
      expect(all.body.items.some((item: { id: string }) => item.id === nextDay.body.id)).toBe(false);

      for (const [page, id] of [...tiedIds, showingLaterId].entries()) {
        const result = await request(http).get(`/showings?${filter}&page=${page + 1}&limit=1`).expect(200);
        expect(result.body).toMatchObject({ total: 3, page: page + 1, limit: 1 });
        expect(result.body.items.map((item: { id: string }) => item.id)).toEqual([id]);
      }
      const desc = await request(http).get(`/showings?${filter}&sort=desc`).expect(200);
      expect(desc.body.items.map((item: { id: string }) => item.id)).toEqual([showingLaterId, ...tiedIds]);
      const empty = await request(http).get(`/showings?${filter}&page=4&limit=1`).expect(200);
      expect(empty.body).toEqual({ items: [], total: 3, page: 4, limit: 1 });
      const unknown = await request(http).get('/showings?filmId=not-a-uuid').expect(200);
      expect(unknown.body.total).toBe(0);
    });

    it('includes midnight but excludes next midnight in the UTC date filter', async () => {
      const day = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
      const end = new Date(Date.parse(day + 'T00:00:00Z') + 86400000).toISOString();
      const first = await request(http).post('/showings').send({ filmId, hallId, startsAt: day + 'T00:00:00Z', price: 100 }).expect(201);
      await request(http).post('/showings').send({ filmId, hallId, startsAt: end, price: 100 }).expect(201);
      const result = await request(http).get('/showings?date=' + day).expect(200);
      expect(result.body.items.map((item: { id: string }) => item.id)).toEqual([first.body.id]);
    });

    it('rolls back both the booking and free seats when another seat conflicts', async () => {
      const source = app.get(DataSource);
      const original = await request(http).post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 3 }] }).expect(201);
      const before = await source.query('SELECT (SELECT count(*)::int FROM bookings) AS bookings, (SELECT count(*)::int FROM booking_seats) AS seats');
      const result = await request(http).post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }, { row: 1, seat: 3 }] }).expect(409);
      expect(result.body).toEqual({
        statusCode: 409, message: 'One or more seats are already booked for this showing',
        path: `/showings/${showingId}/bookings`,
      });
      const after = await source.query('SELECT (SELECT count(*)::int FROM bookings) AS bookings, (SELECT count(*)::int FROM booking_seats) AS seats');
      expect(after).toEqual(before);
      expect(await source.query('SELECT id FROM booking_seats WHERE showing_id = $1 AND row = 1 AND seat = 1', [showingId])).toEqual([]);
      await request(http).delete('/bookings/' + original.body.id).expect(204);
    });

    it('allows exactly one winner among 10 concurrent bookings and frees the seat after deletion', async () => {
      const source = app.get(DataSource);
      const results = await Promise.all(Array.from({ length: 10 }, () =>
        request(http).post(`/showings/${showingId}/bookings`).send({ seats: [{ row: 3, seat: 5 }] }),
      ));
      expect(results.map((result) => result.status).sort()).toEqual([201, ...Array(9).fill(409)]);
      const winner = results.find((result) => result.status === 201)!;
      const stored = await source.query('SELECT count(*)::int AS count FROM bookings WHERE showing_id = $1', [showingId]);
      expect(stored[0].count).toBe(1);
      expect((await source.query('SELECT count(*)::int AS count FROM booking_seats WHERE showing_id = $1', [showingId]))[0].count).toBe(1);
      await request(http).delete('/bookings/' + winner.body.id).expect(204);
      expect(await source.query('SELECT id FROM booking_seats WHERE booking_id = $1', [winner.body.id])).toEqual([]);
      const again = await request(http).post(`/showings/${showingId}/bookings`).send({ seats: [{ row: 3, seat: 5 }] }).expect(201);
      await request(http).delete('/bookings/' + again.body.id).expect(204);
    });


    it('preserves reverse request order in POST and both booking GET routes', async () => {
      const seats = [{ row: 3, seat: 5 }, { row: 2, seat: 4 }, { row: 1, seat: 3 }];
      const created = await request(http).post(`/showings/${showingId}/bookings`)
        .send({ seats }).expect(201);
      expect(created.body.seats).toEqual(seats);
      const byShowing = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      const all = await request(http).get('/bookings').expect(200);
      for (const response of [byShowing, all]) {
        expect(response.body.find((booking: { id: string }) => booking.id === created.body.id)).toEqual(created.body);
      }
      const stored = await app.get(DataSource).query(
        'SELECT row, seat, position FROM booking_seats WHERE booking_id = $1 ORDER BY position', [created.body.id],
      );
      expect(stored).toEqual(seats.map((seat, position) => ({ ...seat, position })));
      await request(http).delete('/bookings/' + created.body.id).expect(204);
    });

    it('commits only the complete winning set for concurrent overlapping multi-seat requests', async () => {
      const showing = await request(http).post('/showings')
        .send({ filmId, hallId, startsAt: futureIso(48), price: 12500 }).expect(201);
      const payloads = [
        [{ row: 2, seat: 2 }, { row: 1, seat: 1 }],
        [{ row: 3, seat: 3 }, { row: 2, seat: 2 }, { row: 1, seat: 2 }],
      ];
      const responses = await Promise.all(payloads.map((seats) =>
        request(http).post(`/showings/${showing.body.id}/bookings`).send({ seats }),
      ));
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      const winnerIndex = responses.findIndex((response) => response.status === 201);
      const winner = responses[winnerIndex].body;
      const expected = payloads[winnerIndex];
      expect(winner.seats).toEqual(expected);
      expect(winner.totalPrice).toBe(expected.length * 12500);
      const source = app.get(DataSource);
      const storedBookings = await source.query('SELECT id FROM bookings WHERE showing_id = $1', [showing.body.id]);
      expect(storedBookings).toEqual([{ id: winner.id }]);
      const storedSeats = await source.query(
        'SELECT row, seat, position FROM booking_seats WHERE showing_id = $1 ORDER BY position', [showing.body.id],
      );
      expect(storedSeats).toEqual(expected.map((seat, position) => ({ ...seat, position })));
      const byShowing = await request(http).get(`/showings/${showing.body.id}/bookings`).expect(200);
      expect(byShowing.body).toEqual([winner]);
      const all = await request(http).get('/bookings').expect(200);
      expect(all.body.find((booking: { id: string }) => booking.id === winner.id)).toEqual(winner);
      const map = await request(http).get(`/showings/${showing.body.id}/seats`).expect(200);
      expect(map.body.filter((seat: { isBooked: boolean }) => seat.isBooked)
        .map(({ row, seat }: { row: number; seat: number }) => ({ row, seat })))
        .toEqual([...expected].sort((a, b) => a.row - b.row || a.seat - b.seat));
      await request(http).delete('/bookings/' + winner.id).expect(204);
    });

    it('enforces the unique seat index even for direct SQL writes', async () => {
      const source = app.get(DataSource);
      const booked = await request(http).post(`/showings/${showingId}/bookings`).send({ seats: [{ row: 2, seat: 1 }] }).expect(201);
      await expect(source.query(
        'INSERT INTO booking_seats (booking_id, showing_id, row, seat, position) VALUES ($1, $2, 2, 1, 0)',
        [booked.body.id, showingId],
      )).rejects.toMatchObject({ driverError: { code: '23505', constraint: 'uq_booking_seats_showing_row_seat' } });
      await request(http).delete('/bookings/' + booked.body.id).expect(204);
    });

    it('preserves HW1 not-found behavior for malformed ids', async () => {
      for (const path of ['/films/no-id', '/halls/no-id', '/showings/no-id', '/showings/no-id/seats']) {
        const response = await request(http).get(path).expect(404);
        expect(response.body.path).toBe(path);
      }
      await request(http).delete('/bookings/no-id').expect(404);
    });

    it('documents the page DTO, query parameters and error shape', () => {
      const doc = SwaggerModule.createDocument(app, new DocumentBuilder().build());
      const operation = doc.paths['/showings'].get!;
      expect(operation.parameters!.map((param) => 'name' in param && param.name))
        .toEqual(expect.arrayContaining(['filmId', 'date', 'page', 'limit', 'sort']));
      expect(doc.components!.schemas!.ShowingPageDto).toHaveProperty('properties.items');
      expect(doc.components!.schemas!.ShowingPageDto).toHaveProperty('properties.total');
      expect(doc.components!.schemas!.ErrorResponseDto).toHaveProperty('properties.path');
    });

    it('persists data across a fresh application instance', async () => {
      const fixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
      const restarted = configureApp(fixture.createNestApplication());
      try {
        await restarted.init();
        const film = await request(restarted.getHttpServer()).get('/films/' + filmId).expect(200);
        expect(film.body.title).toBe('Inception');
      } finally {
        await restarted.close();
      }
    });

    it('runs seed twice without duplicating or changing seeded data', async () => {
      const source = app.get(DataSource);
      await seed(source);
      const snapshot = async () => source.query(`
        SELECT (SELECT count(*)::int FROM films) AS films,
               (SELECT count(*)::int FROM halls) AS halls,
               (SELECT count(*)::int FROM showings) AS showings,
               (SELECT count(*)::int FROM bookings) AS bookings,
               (SELECT count(*)::int FROM booking_seats) AS seats
      `);
      const before = await snapshot();
      const seededShowings = await source.query("SELECT * FROM showings WHERE id::text LIKE '30000000-%' ORDER BY id");
      expect(seededShowings).toHaveLength(4);
      expect(new Set(seededShowings.map((row: { starts_at: Date }) => row.starts_at.toISOString().slice(0, 10))).size).toBe(4);
      await seed(source);
      expect(await snapshot()).toEqual(before);
      expect(await source.query("SELECT * FROM showings WHERE id::text LIKE '30000000-%' ORDER BY id")).toEqual(seededShowings);
    });
  });
});
