-- AlterTable
ALTER TABLE `User` ADD COLUMN `lineId` VARCHAR(100) NOT NULL DEFAULT '',
    ADD COLUMN `mutedTypes` VARCHAR(500) NOT NULL DEFAULT '',
    ADD COLUMN `phone` VARCHAR(50) NOT NULL DEFAULT '',
    ADD COLUMN `position` VARCHAR(100) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `Activity` (
    `id` VARCHAR(191) NOT NULL,
    `ownerId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(190) NOT NULL,
    `type` ENUM('VISIT', 'MEETING', 'CALL', 'SITE', 'DELIVERY', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `date` DATE NOT NULL,
    `endDate` DATE NULL,
    `startTime` VARCHAR(5) NULL,
    `endTime` VARCHAR(5) NULL,
    `jobId` VARCHAR(191) NULL,
    `customerId` VARCHAR(191) NULL,
    `note` VARCHAR(1000) NOT NULL DEFAULT '',
    `done` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Activity_ownerId_date_idx`(`ownerId`, `date`),
    INDEX `Activity_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Activity` ADD CONSTRAINT `Activity_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Activity` ADD CONSTRAINT `Activity_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `Job`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Activity` ADD CONSTRAINT `Activity_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

