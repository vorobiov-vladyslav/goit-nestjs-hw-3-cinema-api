import { MigrationInterface, QueryRunner } from 'typeorm';

// TypeORM extension auto-install is disabled: all schema changes go through migrations.
export class EnablePgcrypto1795305600001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION pgcrypto');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP EXTENSION pgcrypto');
  }
}
