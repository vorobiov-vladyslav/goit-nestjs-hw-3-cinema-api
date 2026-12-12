import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1795305600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // gen_random_uuid() is built in on PostgreSQL 13+. No shared extension is mutated.
    await queryRunner.query(`
      CREATE TABLE films (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        title varchar NOT NULL,
        duration_minutes integer NOT NULL,
        release_year integer NOT NULL
      );
      CREATE TABLE halls (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar NOT NULL CONSTRAINT uq_halls_name UNIQUE,
        rows integer NOT NULL,
        seats_per_row integer NOT NULL
      );
      CREATE TABLE showings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        film_id uuid NOT NULL REFERENCES films(id) ON DELETE RESTRICT,
        hall_id uuid NOT NULL REFERENCES halls(id) ON DELETE RESTRICT,
        starts_at timestamptz NOT NULL,
        price integer NOT NULL
      );
      CREATE TABLE bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        showing_id uuid NOT NULL REFERENCES showings(id) ON DELETE RESTRICT,
        total_price integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE booking_seats (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        showing_id uuid NOT NULL REFERENCES showings(id) ON DELETE RESTRICT,
        row integer NOT NULL,
        seat integer NOT NULL
      );
      CREATE UNIQUE INDEX uq_booking_seats_showing_row_seat ON booking_seats(showing_id, row, seat);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE booking_seats, bookings, showings, halls, films');
  }
}
