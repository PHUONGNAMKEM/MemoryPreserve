-- CreateTable
CREATE TABLE `media` (
    `id` VARCHAR(191) NOT NULL,
    `owner_id` VARCHAR(191) NOT NULL,
    `kind` ENUM('THUMBNAIL', 'CONTENT', 'AVATAR') NOT NULL,
    `storage_key` VARCHAR(191) NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `bytes` INTEGER NOT NULL,
    `lqip` VARCHAR(1000) NOT NULL,
    `memory_id` VARCHAR(191) NULL,
    `detached_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `media_storage_key_key`(`storage_key`),
    INDEX `media_owner_id_kind_idx`(`owner_id`, `kind`),
    INDEX `media_memory_id_idx`(`memory_id`),
    INDEX `media_detached_at_idx`(`detached_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- CreateTable
CREATE TABLE `memories` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(120) NULL,
    `category` ENUM('TECH', 'LESSON', 'SHARING', 'TRAVEL', 'MOMENT', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `memory_date` DATE NOT NULL,
    `tags` JSON NOT NULL,
    `content_html` MEDIUMTEXT NOT NULL,
    `search_text` MEDIUMTEXT NOT NULL,
    `is_favorite` BOOLEAN NOT NULL DEFAULT false,
    `deleted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `memories_user_id_deleted_at_memory_date_id_idx`(`user_id`, `deleted_at`, `memory_date`, `id`),
    INDEX `memories_user_id_deleted_at_created_at_id_idx`(`user_id`, `deleted_at`, `created_at`, `id`),
    INDEX `memories_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- CreateTable
CREATE TABLE `storage_deletions` (
    `storage_key` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`storage_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;

-- AddForeignKey
ALTER TABLE `media` ADD CONSTRAINT `media_owner_id_fkey` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media` ADD CONSTRAINT `media_memory_id_fkey` FOREIGN KEY (`memory_id`) REFERENCES `memories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `memories` ADD CONSTRAINT `memories_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
