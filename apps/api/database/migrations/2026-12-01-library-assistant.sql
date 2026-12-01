CREATE TABLE IF NOT EXISTS material_reviews (
  id VARCHAR(36) PRIMARY KEY,
  material_id VARCHAR(36) NOT NULL,
  member_id VARCHAR(36) NOT NULL,
  rating TINYINT NOT NULL,
  body VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_material FOREIGN KEY (material_id) REFERENCES materials(id),
  CONSTRAINT fk_reviews_member FOREIGN KEY (member_id) REFERENCES members(id),
  CONSTRAINT uq_review_member_material UNIQUE (material_id, member_id),
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
);

DROP PROCEDURE IF EXISTS add_material_genre;

DELIMITER $$
CREATE PROCEDURE add_material_genre()
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'materials'
      AND COLUMN_NAME = 'genre'
  ) THEN
    ALTER TABLE materials
      ADD COLUMN genre ENUM(
        'TERROR',
        'ROMANTICO',
        'FANTASIA',
        'CIENCIA_FICCION',
        'POLICIACO',
        'HISTORICO',
        'AVENTURA',
        'DRAMA',
        'HUMOR',
        'NO_FICCION'
      ) NULL AFTER title;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'materials'
      AND INDEX_NAME = 'idx_materials_genre'
  ) THEN
    CREATE INDEX idx_materials_genre ON materials (genre);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'material_reviews'
      AND INDEX_NAME = 'idx_reviews_material'
  ) THEN
    CREATE INDEX idx_reviews_material ON material_reviews (material_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'material_reviews'
      AND INDEX_NAME = 'idx_reviews_member'
  ) THEN
    CREATE INDEX idx_reviews_member ON material_reviews (member_id);
  END IF;
END$$
DELIMITER ;

CALL add_material_genre();
DROP PROCEDURE IF EXISTS add_material_genre;
