import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSetup1784110972816 implements MigrationInterface {
  name = 'InitialSetup1784110972816';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'drivers_status_enum') THEN
              CREATE TYPE "public"."drivers_status_enum" AS ENUM('AVAILABLE', 'BUSY', 'OFFLINE');
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rides_status_enum') THEN
              CREATE TYPE "public"."rides_status_enum" AS ENUM('REQUESTED', 'SEARCHING', 'ASSIGNED', 'TIMEOUT');
          END IF;
      END$$;
    `);
    await queryRunner.query(
      `CREATE TABLE "drivers" ("id" SERIAL NOT NULL, "name" character varying(255) NOT NULL, "status" "public"."drivers_status_enum" NOT NULL DEFAULT 'AVAILABLE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_92ab3fb69e566d3eb0cae896047" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "rides" ("id" SERIAL NOT NULL, "pickupLatitude" numeric(10,7) NOT NULL, "pickupLongitude" numeric(10,7) NOT NULL, "status" "public"."rides_status_enum" NOT NULL DEFAULT 'REQUESTED', "assignedDriverId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ca6f62fc1e999b139c7f28f07fd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "rides" ADD CONSTRAINT "FK_3287f42653e4f6bce58ad8791ae" FOREIGN KEY ("assignedDriverId") REFERENCES "drivers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "rides" DROP CONSTRAINT "FK_3287f42653e4f6bce58ad8791ae"`);
    await queryRunner.query(`DROP TABLE "rides"`);
    await queryRunner.query(`DROP TABLE "drivers"`);
    await queryRunner.query(`DROP TYPE "public"."rides_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."drivers_status_enum"`);
  }
}
