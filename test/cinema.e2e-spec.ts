import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import { Connection, Types } from 'mongoose';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { seed } from '../src/seed';
import { cleanTestDatabase } from './database-setup';

jest.setTimeout(30000);

const OBJECT_ID = /^[0-9a-f]{24}$/;
const UNKNOWN_ID = '000000000000000000000000';
const BAD_ID = 'not-an-object-id';
const SEED_SHOWING_IDS = [
  '300000000000000000000001',
  '300000000000000000000002',
  '300000000000000000000003',
  '300000000000000000000004',
];

const futureIso = (hoursFromNow: number): string =>
  new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();

describe('Cinema API (e2e, MongoDB)', () => {
  let app: INestApplication;
  let http: any;
  let connection: Connection;

  const showingsDay = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const showingAt = (hour: number): string =>
    `${showingsDay}T${String(hour).padStart(2, '0')}:00:00.000Z`;

  let filmId: string;
  let hallId: string;
  let showingId: string;
  let showingLaterId: string;
  let bookingId: string;

  beforeAll(async () => {
    await cleanTestDatabase();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    http = app.getHttpServer();
    connection = app.get<Connection>(getConnectionToken());
    await connection.syncIndexes();
  });

  afterAll(async () => {
    await app?.close();
    await cleanTestDatabase();
  });

  async function createShowing(startsAt: string, price = 12500, film = filmId, hall = hallId): Promise<string> {
    const response = await request(http)
      .post('/showings')
      .send({ filmId: film, hallId: hall, startsAt, price })
      .expect(201);
    return response.body.id;
  }

  async function getShowingDocument(id: string): Promise<any> {
    return connection.collection('showings').findOne({ _id: new Types.ObjectId(id) });
  }

  function taggedSeats(doc: any): Array<{ row: number; seat: number }> {
    return doc.seats
      .filter((seat: any) => seat.bookingId !== null && seat.bookingId !== undefined)
      .map(({ row, seat }: any) => ({ row, seat }))
      .sort((a: any, b: any) => a.row - b.row || a.seat - b.seat);
  }

  describe('films', () => {
    it('POST /films creates a film with an ObjectId string', async () => {
      const response = await request(http)
        .post('/films')
        .send({ title: 'Inception', durationMinutes: 148, releaseYear: 2010 })
        .expect(201);

      expect(response.body).toMatchObject({
        title: 'Inception',
        durationMinutes: 148,
        releaseYear: 2010,
      });
      expect(response.body.id).toMatch(OBJECT_ID);
      filmId = response.body.id;
    });

    it('POST /films rejects missing fields, wrong types and non-positive duration (400)', async () => {
      await request(http).post('/films').send({ title: 'No duration', releaseYear: 2020 }).expect(400);
      await request(http)
        .post('/films')
        .send({ title: 'Wrong type', durationMinutes: '148', releaseYear: 2020 })
        .expect(400);
      await request(http)
        .post('/films')
        .send({ title: 'Negative', durationMinutes: -5, releaseYear: 2020 })
        .expect(400);
    });

    it('strips unknown fields (whitelist)', async () => {
      const response = await request(http)
        .post('/films')
        .send({ title: 'Whitelist', durationMinutes: 90, releaseYear: 2001, hacker: 'x' })
        .expect(201);
      expect(response.body.hacker).toBeUndefined();
    });

    it('GET /films and GET /films/:id return the film; unknown 404; malformed 400', async () => {
      const list = await request(http).get('/films').expect(200);
      expect(Array.isArray(list.body)).toBe(true);
      expect(list.body.some((film: { id: string }) => film.id === filmId)).toBe(true);

      const response = await request(http).get(`/films/${filmId}`).expect(200);
      expect(response.body.id).toBe(filmId);
      await request(http).get(`/films/${UNKNOWN_ID}`).expect(404);
      await request(http).get(`/films/${BAD_ID}`).expect(400);
    });

    it('PATCH /films/:id updates a subset, rejects nulls/unknown/malformed', async () => {
      const response = await request(http)
        .patch(`/films/${filmId}`)
        .send({ durationMinutes: 150 })
        .expect(200);
      expect(response.body.durationMinutes).toBe(150);
      expect(response.body.title).toBe('Inception');

      await request(http).patch(`/films/${filmId}`).send({ title: null }).expect(400);
      await request(http).patch(`/films/${UNKNOWN_ID}`).send({ title: 'Ghost' }).expect(404);
      await request(http).patch(`/films/${BAD_ID}`).send({ title: 'Ghost' }).expect(400);
    });
  });

  describe('halls', () => {
    it('POST /halls creates a 3x5 hall and GET /halls/:id computes 15 seats', async () => {
      const response = await request(http)
        .post('/halls')
        .send({ name: 'Червона зала', rows: 3, seatsPerRow: 5 })
        .expect(201);

      expect(response.body).toMatchObject({ name: 'Червона зала', rows: 3, seatsPerRow: 5 });
      expect(response.body.id).toMatch(OBJECT_ID);
      hallId = response.body.id;

      const list = await request(http).get('/halls').expect(200);
      expect(list.body.some((hall: { id: string }) => hall.id === hallId)).toBe(true);

      const detail = await request(http).get(`/halls/${hallId}`).expect(200);
      expect(detail.body.seats).toHaveLength(15);
      expect(detail.body.seats[0]).toEqual({ row: 1, seat: 1 });
      expect(detail.body.seats[14]).toEqual({ row: 3, seat: 5 });

      await request(http).get(`/halls/${UNKNOWN_ID}`).expect(404);
      await request(http).get(`/halls/${BAD_ID}`).expect(400);
    });

    it('rejects duplicate name (409) and invalid numbers (400)', async () => {
      await request(http)
        .post('/halls')
        .send({ name: 'Червона зала', rows: 2, seatsPerRow: 2 })
        .expect(409);
      await request(http).post('/halls').send({ name: 'Zero', rows: 0, seatsPerRow: 5 }).expect(400);
      await request(http).post('/halls').send({ name: 'No name' }).expect(400);
      await request(http).post('/halls').send({ name: 'Wrong type', rows: '2', seatsPerRow: 2 }).expect(400);
    });

    it('enforces the unique name index under concurrent creates', async () => {
      const name = `Concurrent hall ${Date.now()}`;
      const responses = await Promise.all([
        request(http).post('/halls').send({ name, rows: 1, seatsPerRow: 1 }),
        request(http).post('/halls').send({ name, rows: 1, seatsPerRow: 1 }),
      ]);
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(await connection.collection('halls').countDocuments({ name })).toBe(1);

      const winner = responses.find((response) => response.status === 201)!;
      await request(http).delete(`/halls/${winner.body.id}`).expect(204);
    });
  });

  describe('showings', () => {
    it('rejects unknown film/hall, bad dates, past dates, float price and malformed ids (400)', async () => {
      await request(http)
        .post('/showings')
        .send({ filmId: UNKNOWN_ID, hallId, startsAt: futureIso(48), price: 12500 })
        .expect(400);
      await request(http)
        .post('/showings')
        .send({ filmId, hallId: UNKNOWN_ID, startsAt: futureIso(48), price: 12500 })
        .expect(400);
      await request(http)
        .post('/showings')
        .send({ filmId: BAD_ID, hallId, startsAt: futureIso(48), price: 12500 })
        .expect(400);
      await request(http)
        .post('/showings')
        .send({ filmId, hallId: BAD_ID, startsAt: futureIso(48), price: 12500 })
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

    it('POST /showings creates showings without seats/bookings in the response', async () => {
      const first = await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: showingAt(10), price: 12500 })
        .expect(201);
      const later = await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: showingAt(14), price: 15000 })
        .expect(201);

      expect(first.body.id).toMatch(OBJECT_ID);
      expect(first.body.filmId).toBe(filmId);
      expect(first.body.hallId).toBe(hallId);
      expect(first.body).not.toHaveProperty('seats');
      expect(first.body).not.toHaveProperty('bookings');
      showingId = first.body.id;
      showingLaterId = later.body.id;
    });

    it('GET /showings returns populated names, page envelope and no nested arrays', async () => {
      const response = await request(http).get('/showings').expect(200);
      expect(Array.isArray(response.body.items)).toBe(true);
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(20);

      const item = response.body.items.find((row: { id: string }) => row.id === showingId);
      expect(item).toMatchObject({ filmTitle: 'Inception', hallName: 'Червона зала' });
      expect(item).not.toHaveProperty('seats');
      expect(item).not.toHaveProperty('bookings');
      expect(item).not.toHaveProperty('_id');
    });

    it('filters by filmId/date, rejects malformed filmId, keeps unknown filmId as empty page', async () => {
      const byFilm = await request(http).get(`/showings?filmId=${filmId}`).expect(200);
      expect(byFilm.body.items.length).toBeGreaterThanOrEqual(2);

      const byDate = await request(http).get(`/showings?date=${showingsDay}`).expect(200);
      expect(byDate.body.items.length).toBeGreaterThanOrEqual(2);
      expect(byDate.body.items.every((item: { startsAt: string }) => item.startsAt.startsWith(showingsDay))).toBe(true);

      await request(http).get('/showings?filmId=not-an-object-id').expect(400);
      const unknown = await request(http).get(`/showings?filmId=${UNKNOWN_ID}`).expect(200);
      expect(unknown.body).toMatchObject({ items: [], total: 0, page: 1, limit: 20 });
      await request(http).get('/showings?date=01.06.2027').expect(400);
      await request(http).get('/showings?date=2027-02-31').expect(400);
    });

    it('uses database filtering, pagination, both sort directions and _id tie-breaker', async () => {
      const tied = await createShowing(showingAt(10));
      const otherFilm = await request(http)
        .post('/films')
        .send({ title: 'Other', durationMinutes: 80, releaseYear: 2020 })
        .expect(201);
      await request(http)
        .post('/showings')
        .send({ filmId: otherFilm.body.id, hallId, startsAt: showingAt(10), price: 100 })
        .expect(201);
      await request(http)
        .post('/showings')
        .send({ filmId, hallId, startsAt: futureIso(24 * 6), price: 100 })
        .expect(201);

      const filter = `filmId=${filmId}&date=${showingsDay}`;
      const all = await request(http).get('/showings?' + filter).expect(200);
      const tiedIds = [showingId, tied].sort();
      expect(all.body).toMatchObject({ total: 3, page: 1, limit: 20 });
      expect(all.body.items.map((item: { id: string }) => item.id)).toEqual([...tiedIds, showingLaterId]);

      for (const [page, id] of [...tiedIds, showingLaterId].entries()) {
        const result = await request(http).get(`/showings?${filter}&page=${page + 1}&limit=1`).expect(200);
        expect(result.body).toMatchObject({ total: 3, page: page + 1, limit: 1 });
        expect(result.body.items.map((item: { id: string }) => item.id)).toEqual([id]);
      }

      const desc = await request(http).get(`/showings?${filter}&sort=desc`).expect(200);
      expect(desc.body.items.map((item: { id: string }) => item.id)).toEqual([showingLaterId, ...tiedIds]);

      const empty = await request(http).get(`/showings?${filter}&page=4&limit=1`).expect(200);
      expect(empty.body).toEqual({ items: [], total: 3, page: 4, limit: 1 });
    });

    it('GET /showings/:id returns populated names and no arrays; unknown/malformed', async () => {
      const response = await request(http).get(`/showings/${showingId}`).expect(200);
      expect(response.body).toMatchObject({
        id: showingId,
        filmTitle: 'Inception',
        hallName: 'Червона зала',
        price: 12500,
      });
      expect(response.body).not.toHaveProperty('seats');
      expect(response.body).not.toHaveProperty('bookings');
      await request(http).get(`/showings/${UNKNOWN_ID}`).expect(404);
      await request(http).get(`/showings/${BAD_ID}`).expect(400);
    });

    it('GET /showings/:id/seats returns the full hall map; unknown/malformed', async () => {
      const response = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      expect(response.body).toHaveLength(15);
      expect(response.body.every((seat: { isBooked: boolean }) => seat.isBooked === false)).toBe(true);
      await request(http).get(`/showings/${UNKNOWN_ID}/seats`).expect(404);
      await request(http).get(`/showings/${BAD_ID}/seats`).expect(400);
    });
  });

  describe('bookings', () => {
    it('POST books seats atomically and returns request order and totalPrice', async () => {
      const response = await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 2 }, { row: 1, seat: 3 }] })
        .expect(201);

      expect(response.body.id).toMatch(OBJECT_ID);
      expect(response.body.showingId).toBe(showingId);
      expect(response.body.totalPrice).toBe(25000);
      expect(response.body.seats).toEqual([{ row: 1, seat: 2 }, { row: 1, seat: 3 }]);
      bookingId = response.body.id;

      const doc = await getShowingDocument(showingId);
      expect(doc.bookings).toHaveLength(1);
      expect(String(doc.bookings[0]._id)).toBe(bookingId);
      expect(doc.bookings[0].totalPrice).toBe(25000);
      expect(taggedSeats(doc)).toEqual([{ row: 1, seat: 2 }, { row: 1, seat: 3 }]);
    });

    it('both booking GET routes return the booking; unknown/malformed ids', async () => {
      const all = await request(http).get('/bookings').expect(200);
      expect(all.body.some((item: { id: string }) => item.id === bookingId)).toBe(true);

      const byShowing = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      expect(byShowing.body).toHaveLength(1);
      expect(byShowing.body[0].id).toBe(bookingId);

      await request(http).get(`/showings/${UNKNOWN_ID}/bookings`).expect(404);
      await request(http).get(`/showings/${BAD_ID}/bookings`).expect(400);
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
      const before = await getShowingDocument(showingId);
      await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 2 }, { row: 2, seat: 1 }] })
        .expect(409);
      const after = await getShowingDocument(showingId);

      expect(after.bookings).toHaveLength(before.bookings.length);
      expect(taggedSeats(after)).toEqual(taggedSeats(before));
      expect(after.seats.find((seat: any) => seat.row === 2 && seat.seat === 1).bookingId).toBeNull();
    });

    it('invalid seat payloads and unknown/malformed showings are 400/404 with no writes', async () => {
      const before = await getShowingDocument(showingId);
      const payloads: unknown[] = [
        [],
        [{}],
        [{ seat: 1 }],
        [{ row: 1 }],
        [{ row: 0, seat: 1 }],
        [{ row: 1, seat: -1 }],
        [{ row: '1', seat: 2 }],
        [{ row: 1.5, seat: 2 }],
        [null],
        [{ row: 2, seat: 2 }, { row: 2, seat: 2 }],
        [{ row: 4, seat: 1 }],
      ];
      for (const seats of payloads) {
        await request(http).post(`/showings/${showingId}/bookings`).send({ seats }).expect(400);
      }
      await request(http)
        .post(`/showings/${BAD_ID}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(400);
      await request(http)
        .post(`/showings/${UNKNOWN_ID}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(404);

      const after = await getShowingDocument(showingId);
      expect(after.bookings).toHaveLength(before.bookings.length);
      expect(taggedSeats(after)).toEqual(taggedSeats(before));
    });

    it('DELETE frees seats and removes the booking; second delete 404; malformed 400', async () => {
      await request(http).delete(`/bookings/${bookingId}`).expect(204);
      await request(http).delete(`/bookings/${bookingId}`).expect(404);
      await request(http).delete(`/bookings/${BAD_ID}`).expect(400);

      const seats = await request(http).get(`/showings/${showingId}/seats`).expect(200);
      expect(seats.body.every((seat: { isBooked: boolean }) => seat.isBooked === false)).toBe(true);
      const bookings = await request(http).get(`/showings/${showingId}/bookings`).expect(200);
      expect(bookings.body).toEqual([]);

      const again = await request(http)
        .post(`/showings/${showingId}/bookings`)
        .send({ seats: [{ row: 1, seat: 2 }] })
        .expect(201);
      await request(http).delete(`/bookings/${again.body.id}`).expect(204);
    });

    it('a stale cancelled booking id cannot free a newer booking', async () => {
      const showing = await createShowing(futureIso(100));
      const first = await request(http)
        .post(`/showings/${showing}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(201);
      await request(http).delete(`/bookings/${first.body.id}`).expect(204);

      const second = await request(http)
        .post(`/showings/${showing}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(201);
      await request(http).delete(`/bookings/${first.body.id}`).expect(404);

      const map = await request(http).get(`/showings/${showing}/seats`).expect(200);
      expect(map.body.find((seat: any) => seat.row === 1 && seat.seat === 1).isBooked).toBe(true);
      const bookings = await request(http).get(`/showings/${showing}/bookings`).expect(200);
      expect(bookings.body.map((item: { id: string }) => item.id)).toEqual([second.body.id]);
      await request(http).delete(`/bookings/${second.body.id}`).expect(204);
    });

    it('10 concurrent requests for one seat: exactly one 201, nine 409, one reservation', async () => {
      const showing = await createShowing(futureIso(200));
      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          request(http).post(`/showings/${showing}/bookings`).send({ seats: [{ row: 3, seat: 5 }] }),
        ),
      );
      expect(responses.map((response) => response.status).sort()).toEqual([201, ...Array(9).fill(409)]);

      const doc = await getShowingDocument(showing);
      expect(doc.bookings).toHaveLength(1);
      expect(taggedSeats(doc)).toEqual([{ row: 3, seat: 5 }]);
      const winner = responses.find((response) => response.status === 201)!;
      expect(String(doc.bookings[0]._id)).toBe(winner.body.id);
      await request(http).delete(`/bookings/${winner.body.id}`).expect(204);
    });

    it('concurrent overlapping multi-seat requests: one complete winner, no partial loser', async () => {
      const showing = await createShowing(futureIso(300));
      const payloads = [
        [{ row: 2, seat: 2 }, { row: 1, seat: 1 }],
        [{ row: 3, seat: 3 }, { row: 2, seat: 2 }, { row: 1, seat: 2 }],
      ];
      const responses = await Promise.all(
        payloads.map((seats) =>
          request(http).post(`/showings/${showing}/bookings`).send({ seats }),
        ),
      );
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      const winnerIndex = responses.findIndex((response) => response.status === 201);
      const winner = responses[winnerIndex].body;

      const doc = await getShowingDocument(showing);
      expect(doc.bookings).toHaveLength(1);
      expect(taggedSeats(doc)).toEqual(
        payloads[winnerIndex]
          .map(({ row, seat }) => ({ row, seat }))
          .sort((a, b) => a.row - b.row || a.seat - b.seat),
      );
      expect(doc.bookings[0].totalPrice).toBe(payloads[winnerIndex].length * 12500);

      const loserSeats = payloads[1 - winnerIndex];
      for (const loser of loserSeats) {
        if (!payloads[winnerIndex].some((seat) => seat.row === loser.row && seat.seat === loser.seat)) {
          expect(doc.seats.find((seat: any) => seat.row === loser.row && seat.seat === loser.seat).bookingId).toBeNull();
        }
      }
      await request(http).delete(`/bookings/${winner.id}`).expect(204);
    });

    it('concurrent non-overlapping requests both succeed; duplicate cancel is 204/404', async () => {
      const showing = await createShowing(futureIso(400));
      const [a, b] = await Promise.all([
        request(http)
          .post(`/showings/${showing}/bookings`)
          .send({ seats: [{ row: 1, seat: 1 }, { row: 1, seat: 2 }] }),
        request(http)
          .post(`/showings/${showing}/bookings`)
          .send({ seats: [{ row: 2, seat: 1 }, { row: 2, seat: 2 }] }),
      ]);
      expect([a.status, b.status]).toEqual([201, 201]);

      const doc = await getShowingDocument(showing);
      expect(doc.bookings).toHaveLength(2);
      expect(taggedSeats(doc)).toEqual([
        { row: 1, seat: 1 },
        { row: 1, seat: 2 },
        { row: 2, seat: 1 },
        { row: 2, seat: 2 },
      ]);

      const cancels = await Promise.all([
        request(http).delete(`/bookings/${a.body.id}`),
        request(http).delete(`/bookings/${a.body.id}`),
      ]);
      expect(cancels.map((response) => response.status).sort()).toEqual([204, 404]);

      const map = await request(http).get(`/showings/${showing}/seats`).expect(200);
      const booked = map.body
        .filter((seat: { isBooked: boolean }) => seat.isBooked)
        .map(({ row, seat }: { row: number; seat: number }) => `${row}:${seat}`);
      expect(booked).toEqual(['2:1', '2:2']);
      await request(http).delete(`/bookings/${b.body.id}`).expect(204);
    });
  });

  describe('deleting films and halls', () => {
    it('referenced film/hall cannot be deleted (409); unknown 404; malformed 400', async () => {
      await request(http).delete(`/films/${filmId}`).expect(409);
      await request(http).delete(`/halls/${hallId}`).expect(409);
      await request(http).delete(`/films/${UNKNOWN_ID}`).expect(404);
      await request(http).delete(`/halls/${UNKNOWN_ID}`).expect(404);
      await request(http).delete(`/films/${BAD_ID}`).expect(400);
      await request(http).delete(`/halls/${BAD_ID}`).expect(400);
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
  });

  describe('validation and documentation', () => {
    it.each([
      'page=0',
      'page=-1',
      'page=1.5',
      'page=no',
      'page=',
      'page=1&page=2',
      'limit=0',
      'limit=101',
      'limit=2.5',
      'limit=no',
      'sort=ASC',
      'sort=other',
      'filmId=not-an-object-id',
    ])('rejects invalid query %s with the global error shape', async (query) => {
      const response = await request(http).get('/showings?' + query).expect(400);
      expect(response.body).toEqual({
        statusCode: 400,
        message: expect.any(Array),
        path: '/showings?' + query,
      });
    });

    it('documents ObjectId formats, query parameters and error responses', () => {
      const doc = SwaggerModule.createDocument(app, new DocumentBuilder().build());
      expect(doc.paths['/films/{id}'].get!.responses!['400']).toBeDefined();
      expect(doc.paths['/showings/{id}/seats'].get!.responses!['400']).toBeDefined();
      expect(doc.paths['/bookings/{id}'].delete!.responses!['400']).toBeDefined();
      const parameters = doc.paths['/showings'].get!.parameters!.map((parameter) => 'name' in parameter && parameter.name);
      expect(parameters).toEqual(expect.arrayContaining(['filmId', 'date', 'page', 'limit', 'sort']));
      expect((doc.components!.schemas!.ShowingPageDto as any).properties).toHaveProperty('items');
      expect((doc.components!.schemas!.FilmResponseDto as any).properties.id.example).toMatch(OBJECT_ID);
      expect((doc.components!.schemas!.ErrorResponseDto as any).properties).toHaveProperty('path');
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
  });

  describe('seed', () => {
    it('runs twice with no duplicates and does not damage an existing booking', async () => {
      const existingShowing = await createShowing(futureIso(500));
      const existingBooking = await request(http)
        .post(`/showings/${existingShowing}/bookings`)
        .send({ seats: [{ row: 1, seat: 1 }] })
        .expect(201);

      await seed(app);
      const snapshot = async () => {
        const result: Record<string, unknown> = {};
        for (const name of ['films', 'halls', 'showings']) {
          result[name] = await connection.collection(name).find().sort({ _id: 1 }).toArray();
        }
        return result;
      };
      const before = await snapshot();
      const seededShowings = await connection
        .collection('showings')
        .find({ _id: { $in: SEED_SHOWING_IDS.map((id) => new Types.ObjectId(id)) } })
        .sort({ _id: 1 })
        .toArray();
      expect(seededShowings).toHaveLength(4);
      expect(new Set(seededShowings.map((showing) => showing.startsAt.toISOString().slice(0, 10))).size).toBe(4);
      expect(seededShowings.filter((showing) => showing.bookings.length > 0)).toHaveLength(1);

      await seed(app);
      expect(await snapshot()).toEqual(before);

      const preserved = await request(http).get(`/showings/${existingShowing}/bookings`).expect(200);
      expect(preserved.body.map((item: { id: string }) => item.id)).toEqual([existingBooking.body.id]);
      await request(http).delete(`/bookings/${existingBooking.body.id}`).expect(204);
    });
  });
});
