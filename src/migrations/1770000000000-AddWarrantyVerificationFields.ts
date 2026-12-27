import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWarrantyVerificationFields1770000000000 implements MigrationInterface {
  name = 'AddWarrantyVerificationFields1770000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`warranties\`
      ADD COLUMN \`status\` ENUM('PENDING_VERIFICATION', 'ACTIVE', 'REJECTED') NOT NULL DEFAULT 'ACTIVE',
      ADD COLUMN \`receiptUrl\` varchar(255) NULL,
      ADD COLUMN \`rejectionReason\` varchar(255) NULL,
      ADD COLUMN \`registeredBy\` ENUM('SELLER', 'CUSTOMER') NOT NULL DEFAULT 'SELLER'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`warranties\`
      DROP COLUMN \`registeredBy\`,
      DROP COLUMN \`rejectionReason\`,
      DROP COLUMN \`receiptUrl\`,
      DROP COLUMN \`status\`
    `);
  }
}
