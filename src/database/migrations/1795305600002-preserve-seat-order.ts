import { MigrationInterface, QueryRunner } from 'typeorm';

export class PreserveSeatOrder1795305600002 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE booking_seats ADD COLUMN position integer');
    // Historical requests were not stored in order. Preserve their previous GET order.
    await queryRunner.query(`
      UPDATE booking_seats AS seat
      SET position = ordered.position
      FROM (
        SELECT id, (row_number() OVER (PARTITION BY booking_id ORDER BY row, seat, id) - 1)::integer AS position
        FROM booking_seats
      ) AS ordered
      WHERE seat.id = ordered.id
    `);
    await queryRunner.query('ALTER TABLE booking_seats ALTER COLUMN position SET NOT NULL');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE booking_seats DROP COLUMN position');
  }
}
