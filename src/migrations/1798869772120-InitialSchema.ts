import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798869772120 implements MigrationInterface {
  name = 'InitialSchema1798869772120';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`categories\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(100) NOT NULL, \`description\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_8b0be371d28245da6e4f4b6187\` (\`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(100) NOT NULL, \`email\` varchar(150) NOT NULL, \`phone\` varchar(20) NULL, \`password\` varchar(100) NOT NULL, \`role\` enum ('ADMIN', 'SELLER', 'TECHNICIAN', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER', \`isActive\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`products\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(150) NOT NULL, \`brand\` varchar(100) NULL, \`warrantyMonths\` int NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`categoryId\` varchar(36) NOT NULL, \`sellerId\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`warranties\` (\`id\` varchar(36) NOT NULL, \`serialNumber\` varchar(100) NOT NULL, \`purchaseDate\` date NOT NULL, \`expiryDate\` date NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT 1, \`status\` enum ('PENDING_VERIFICATION', 'ACTIVE', 'REJECTED') NOT NULL DEFAULT 'ACTIVE', \`receiptUrl\` varchar(255) NULL, \`rejectionReason\` varchar(255) NULL, \`registeredBy\` enum ('SELLER', 'CUSTOMER') NOT NULL DEFAULT 'SELLER', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`productId\` varchar(36) NOT NULL, \`customerId\` varchar(36) NOT NULL, \`sellerId\` varchar(36) NOT NULL, UNIQUE INDEX \`IDX_1e5425df98e350c82b209bb88e\` (\`productId\`, \`serialNumber\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`password_reset_tokens\` (\`id\` varchar(36) NOT NULL, \`tokenHash\` varchar(255) NOT NULL, \`expiresAt\` datetime NOT NULL, \`usedAt\` datetime NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`userId\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`claims\` (\`id\` varchar(36) NOT NULL, \`issueDescription\` text NOT NULL, \`status\` enum ('PENDING', 'APPROVED', 'REJECTED', 'IN_REPAIR', 'RESOLVED', 'CANCELLED') NOT NULL DEFAULT 'PENDING', \`rejectionReason\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`warrantyId\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`feedback\` (\`id\` varchar(36) NOT NULL, \`rating\` int NOT NULL, \`comment\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`repairId\` varchar(36) NOT NULL, \`customerId\` varchar(36) NOT NULL, UNIQUE INDEX \`REL_701d18d1957952f3331141cf51\` (\`repairId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`parts\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(150) NOT NULL, \`sku\` varchar(50) NOT NULL, \`stock\` int NOT NULL DEFAULT '0', \`minStock\` int NOT NULL DEFAULT '5', \`unitPrice\` decimal(10,2) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_2d1c72942ded6b48c5b03036db\` (\`sku\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`repair_parts\` (\`id\` varchar(36) NOT NULL, \`quantity\` int NOT NULL, \`repairId\` varchar(36) NOT NULL, \`partId\` varchar(36) NOT NULL, UNIQUE INDEX \`IDX_46a1b8d2bbca3ad98867b7c45d\` (\`repairId\`, \`partId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`repairs\` (\`id\` varchar(36) NOT NULL, \`status\` enum ('ASSIGNED', 'IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'ASSIGNED', \`notes\` text NULL, \`completedAt\` datetime NULL, \`dueDate\` date NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`claimId\` varchar(36) NOT NULL, \`technicianId\` varchar(36) NOT NULL, UNIQUE INDEX \`REL_fb272d8e97901d6fd082d84be8\` (\`claimId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`notifications\` (\`id\` varchar(36) NOT NULL, \`type\` enum ('CLAIM_STATUS', 'REPAIR_ASSIGNED', 'WARRANTY_EXPIRY', 'REGISTRATION', 'LOW_STOCK') NOT NULL, \`title\` varchar(150) NOT NULL, \`message\` varchar(500) NOT NULL, \`link\` varchar(255) NULL, \`isRead\` tinyint NOT NULL DEFAULT 0, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`userId\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`claim_history\` (\`id\` varchar(36) NOT NULL, \`fromStatus\` enum ('PENDING', 'APPROVED', 'REJECTED', 'IN_REPAIR', 'RESOLVED', 'CANCELLED') NULL, \`toStatus\` enum ('PENDING', 'APPROVED', 'REJECTED', 'IN_REPAIR', 'RESOLVED', 'CANCELLED') NOT NULL, \`note\` varchar(500) NULL, \`changedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`claimId\` varchar(36) NOT NULL, \`changedById\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`claim_attachments\` (\`id\` varchar(36) NOT NULL, \`fileUrl\` varchar(255) NOT NULL, \`fileName\` varchar(255) NOT NULL, \`mimeType\` varchar(50) NOT NULL, \`sizeBytes\` int NOT NULL, \`uploadedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`claimId\` varchar(36) NOT NULL, \`uploadedById\` varchar(36) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` ADD CONSTRAINT \`FK_ff56834e735fa78a15d0cf21926\` FOREIGN KEY (\`categoryId\`) REFERENCES \`categories\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` ADD CONSTRAINT \`FK_e40a1dd2909378f0da1f34f7bd6\` FOREIGN KEY (\`sellerId\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` ADD CONSTRAINT \`FK_31fbcb1ace70b39c2391fb33bb9\` FOREIGN KEY (\`productId\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` ADD CONSTRAINT \`FK_48e37bcd4880c58ba222889a658\` FOREIGN KEY (\`customerId\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` ADD CONSTRAINT \`FK_51dd8f2338259f754c397b2b899\` FOREIGN KEY (\`sellerId\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`password_reset_tokens\` ADD CONSTRAINT \`FK_d6a19d4b4f6c62dcd29daa497e2\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`claims\` ADD CONSTRAINT \`FK_e1200d5c00bcbc3c6ca37d1c5da\` FOREIGN KEY (\`warrantyId\`) REFERENCES \`warranties\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`feedback\` ADD CONSTRAINT \`FK_701d18d1957952f3331141cf518\` FOREIGN KEY (\`repairId\`) REFERENCES \`repairs\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`feedback\` ADD CONSTRAINT \`FK_ef6487793b8d734158bfe95ce5f\` FOREIGN KEY (\`customerId\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`repair_parts\` ADD CONSTRAINT \`FK_480938819038388e598cc8c60be\` FOREIGN KEY (\`repairId\`) REFERENCES \`repairs\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`repair_parts\` ADD CONSTRAINT \`FK_6e5dd770702d0f76fe655f1c965\` FOREIGN KEY (\`partId\`) REFERENCES \`parts\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`repairs\` ADD CONSTRAINT \`FK_fb272d8e97901d6fd082d84be84\` FOREIGN KEY (\`claimId\`) REFERENCES \`claims\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`repairs\` ADD CONSTRAINT \`FK_84257724e9009abf803f49c225d\` FOREIGN KEY (\`technicianId\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`notifications\` ADD CONSTRAINT \`FK_692a909ee0fa9383e7859f9b406\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_history\` ADD CONSTRAINT \`FK_fe6f988aef90516fe97b1713a44\` FOREIGN KEY (\`claimId\`) REFERENCES \`claims\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_history\` ADD CONSTRAINT \`FK_f8b6d6761147d59ec596b0bac78\` FOREIGN KEY (\`changedById\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_attachments\` ADD CONSTRAINT \`FK_f316e6d7ba40bd79b6daf907102\` FOREIGN KEY (\`claimId\`) REFERENCES \`claims\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_attachments\` ADD CONSTRAINT \`FK_7cd5c99e34b69bb0450a9e17074\` FOREIGN KEY (\`uploadedById\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`claim_attachments\` DROP FOREIGN KEY \`FK_7cd5c99e34b69bb0450a9e17074\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_attachments\` DROP FOREIGN KEY \`FK_f316e6d7ba40bd79b6daf907102\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_history\` DROP FOREIGN KEY \`FK_f8b6d6761147d59ec596b0bac78\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`claim_history\` DROP FOREIGN KEY \`FK_fe6f988aef90516fe97b1713a44\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`notifications\` DROP FOREIGN KEY \`FK_692a909ee0fa9383e7859f9b406\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`repairs\` DROP FOREIGN KEY \`FK_84257724e9009abf803f49c225d\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`repairs\` DROP FOREIGN KEY \`FK_fb272d8e97901d6fd082d84be84\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`repair_parts\` DROP FOREIGN KEY \`FK_6e5dd770702d0f76fe655f1c965\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`repair_parts\` DROP FOREIGN KEY \`FK_480938819038388e598cc8c60be\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`feedback\` DROP FOREIGN KEY \`FK_ef6487793b8d734158bfe95ce5f\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`feedback\` DROP FOREIGN KEY \`FK_701d18d1957952f3331141cf518\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`claims\` DROP FOREIGN KEY \`FK_e1200d5c00bcbc3c6ca37d1c5da\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`password_reset_tokens\` DROP FOREIGN KEY \`FK_d6a19d4b4f6c62dcd29daa497e2\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` DROP FOREIGN KEY \`FK_51dd8f2338259f754c397b2b899\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` DROP FOREIGN KEY \`FK_48e37bcd4880c58ba222889a658\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`warranties\` DROP FOREIGN KEY \`FK_31fbcb1ace70b39c2391fb33bb9\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_e40a1dd2909378f0da1f34f7bd6\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_ff56834e735fa78a15d0cf21926\``,
    );
    await queryRunner.query(`DROP TABLE \`claim_attachments\``);
    await queryRunner.query(`DROP TABLE \`claim_history\``);
    await queryRunner.query(`DROP TABLE \`notifications\``);
    await queryRunner.query(
      `DROP INDEX \`REL_fb272d8e97901d6fd082d84be8\` ON \`repairs\``,
    );
    await queryRunner.query(`DROP TABLE \`repairs\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_46a1b8d2bbca3ad98867b7c45d\` ON \`repair_parts\``,
    );
    await queryRunner.query(`DROP TABLE \`repair_parts\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_2d1c72942ded6b48c5b03036db\` ON \`parts\``,
    );
    await queryRunner.query(`DROP TABLE \`parts\``);
    await queryRunner.query(
      `DROP INDEX \`REL_701d18d1957952f3331141cf51\` ON \`feedback\``,
    );
    await queryRunner.query(`DROP TABLE \`feedback\``);
    await queryRunner.query(`DROP TABLE \`claims\``);
    await queryRunner.query(`DROP TABLE \`password_reset_tokens\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_1e5425df98e350c82b209bb88e\` ON \`warranties\``,
    );
    await queryRunner.query(`DROP TABLE \`warranties\``);
    await queryRunner.query(`DROP TABLE \`products\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``,
    );
    await queryRunner.query(`DROP TABLE \`users\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_8b0be371d28245da6e4f4b6187\` ON \`categories\``,
    );
    await queryRunner.query(`DROP TABLE \`categories\``);
  }
}
