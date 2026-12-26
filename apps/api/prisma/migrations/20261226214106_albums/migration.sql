-- AlterTable
ALTER TABLE `media` MODIFY `kind` ENUM('THUMBNAIL', 'CONTENT', 'AVATAR', 'FRAME_TEXTURE', 'SYSTEM') NOT NULL;

-- CreateTable
CREATE TABLE `albums` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(80) NOT NULL,
    `description` VARCHAR(500) NULL,
    `cover_memory_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `albums_user_id_updated_at_idx`(`user_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- CreateTable
CREATE TABLE `album_items` (
    `album_id` VARCHAR(191) NOT NULL,
    `memory_id` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL,

    INDEX `album_items_album_id_position_idx`(`album_id`, `position`),
    INDEX `album_items_memory_id_idx`(`memory_id`),
    PRIMARY KEY (`album_id`, `memory_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- AddForeignKey
ALTER TABLE `albums` ADD CONSTRAINT `albums_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `albums` ADD CONSTRAINT `albums_cover_memory_id_fkey` FOREIGN KEY (`cover_memory_id`) REFERENCES `memories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `album_items` ADD CONSTRAINT `album_items_album_id_fkey` FOREIGN KEY (`album_id`) REFERENCES `albums`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `album_items` ADD CONSTRAINT `album_items_memory_id_fkey` FOREIGN KEY (`memory_id`) REFERENCES `memories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
