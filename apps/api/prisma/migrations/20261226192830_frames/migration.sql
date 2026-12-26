-- AlterTable
ALTER TABLE `media` MODIFY `kind` ENUM('THUMBNAIL', 'CONTENT', 'AVATAR', 'FRAME_TEXTURE') NOT NULL;

-- AlterTable
ALTER TABLE `memories` ADD COLUMN `frame` JSON NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `default_frame` JSON NULL;

-- CreateTable
CREATE TABLE `frame_templates` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(40) NOT NULL,
    `config` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `frame_templates_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- AddForeignKey
ALTER TABLE `frame_templates` ADD CONSTRAINT `frame_templates_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
