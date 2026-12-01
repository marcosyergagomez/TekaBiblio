-- 1000 libros con estilo, 200 ejemplares prestados y 500 resenas
-- repartidas en los primeros 50 titulos (10 socios lectores).

DROP PROCEDURE IF EXISTS seed_reader_library;

DELIMITER $$
CREATE PROCEDURE seed_reader_library()
BEGIN
  DECLARE i INT DEFAULT 1;
  DECLARE r INT DEFAULT 1;
  DECLARE genre VARCHAR(32);
  DECLARE home_branch VARCHAR(36);
  DECLARE other_branch VARCHAR(36);
  DECLARE material_id VARCHAR(36);
  DECLARE copy_id VARCHAR(36);
  DECLARE loan_copy_id VARCHAR(36);
  DECLARE member_id VARCHAR(36);
  DECLARE user_id VARCHAR(36);
  DECLARE title VARCHAR(220);
  DECLARE noun VARCHAR(40);
  DECLARE adjective VARCHAR(40);
  DECLARE rating INT;
  DECLARE review_body VARCHAR(500);
  DECLARE level VARCHAR(16);
  DECLARE pass_hash VARCHAR(255);

  SET pass_hash = 'scrypt:a1b2c3d4e5f60718293a4b5c6d7e8f90:925463ddf3313a26df774e5391fadb3276325b1f37dca4825f926dacec80577c';

  WHILE i <= 10 DO
    SET user_id = CONCAT('u_reader_', LPAD(i, 2, '0'));
    SET member_id = CONCAT('mbr_reader_', LPAD(i, 2, '0'));
    SET home_branch = ELT(
      ((i - 1) MOD 5) + 1,
      'branch_centro',
      'branch_norte',
      'branch_sur',
      'branch_este',
      'branch_oeste'
    );
    SET level = ELT(((i - 1) MOD 3) + 1, 'BRONCE', 'PLATA', 'ORO');

    INSERT IGNORE INTO users (id, branch_id, email, password_hash, role, full_name, status)
    VALUES (
      user_id,
      home_branch,
      CONCAT('socio.lector', LPAD(i, 2, '0'), '@tekabiblio.local'),
      pass_hash,
      'socio',
      CONCAT('Socio Lector ', LPAD(i, 2, '0')),
      'ACTIVE'
    );

    INSERT IGNORE INTO members (id, user_id, home_branch_id, membership_level, debt_total)
    VALUES (member_id, user_id, home_branch, level, 0.00);

    SET i = i + 1;
  END WHILE;

  SET i = 1;
  WHILE i <= 1000 DO
    SET material_id = CONCAT('mat_lib_', LPAD(i, 4, '0'));
    SET genre = ELT(
      ((i - 1) MOD 10) + 1,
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
    );
    SET home_branch = ELT(
      ((i - 1) MOD 5) + 1,
      'branch_centro',
      'branch_norte',
      'branch_sur',
      'branch_este',
      'branch_oeste'
    );
    SET noun = ELT(
      ((i - 1) MOD 40) + 1,
      'faro', 'jardin', 'invierno', 'puente', 'bosque', 'retrato', 'viaje', 'isla', 'torre', 'puerto',
      'luna', 'sombra', 'puerta', 'reloj', 'mapa', 'voz', 'rio', 'carta', 'barrio', 'teatro',
      'museo', 'tren', 'camino', 'desierto', 'castillo', 'biblioteca', 'violin', 'espejo', 'horizonte', 'mercado',
      'catedral', 'taller', 'lluvia', 'nieve', 'valle', 'costa', 'muelle', 'molino', 'campana', 'pozo'
    );
    SET adjective = ELT(
      FLOOR((i - 1) / 40) + 1,
      'rojo', 'secreto', 'eterno', 'oscuro', 'blanco', 'perdido', 'dorado', 'lento', 'antiguo', 'quieto',
      'frio', 'largo', 'breve', 'oculto', 'lejano', 'primero', 'ultimo', 'negro', 'verde', 'azul',
      'roto', 'fiel', 'mudo', 'claro', 'grave'
    );
    SET title = CONCAT(UPPER(LEFT(noun, 1)), SUBSTRING(noun, 2), ' ', adjective);

    INSERT IGNORE INTO materials (
      id, title, genre, material_type, release_date, home_branch_id, base_price
    ) VALUES (
      material_id,
      title,
      genre,
      'LIBRO',
      DATE_ADD('1990-01-01', INTERVAL i DAY),
      home_branch,
      2.50
    );

    SET copy_id = CONCAT('copy_lib_', LPAD(i, 4, '0'));
    INSERT IGNORE INTO copies (id, material_id, branch_id, inventory_code, status)
    VALUES (copy_id, material_id, home_branch, CONCAT('INV-LIB-', LPAD(i, 4, '0')), 'AVAILABLE');

    IF i <= 200 THEN
      SET other_branch = ELT(
        (i MOD 5) + 1,
        'branch_centro',
        'branch_norte',
        'branch_sur',
        'branch_este',
        'branch_oeste'
      );
      SET loan_copy_id = CONCAT('copy_lib_', LPAD(i, 4, '0'), 'b');
      SET member_id = CONCAT('mbr_reader_', LPAD(((i - 1) MOD 10) + 1, 2, '0'));
      SET level = ELT((((i - 1) MOD 10) MOD 3) + 1, 'BRONCE', 'PLATA', 'ORO');

      INSERT IGNORE INTO copies (id, material_id, branch_id, inventory_code, status)
      VALUES (
        loan_copy_id,
        material_id,
        other_branch,
        CONCAT('INV-LIB-', LPAD(i, 4, '0'), 'B'),
        'ON_LOAN'
      );

      INSERT IGNORE INTO loans (
        id, member_id, copy_id, source_branch_id, target_branch_id, membership_level,
        material_type, base_price, level_adjustment, final_price, shipment_fee, status,
        renewal_count, starts_at, due_at, returned_at, late_fee_amount
      ) VALUES (
        CONCAT('loan_act_', LPAD(i, 4, '0')),
        member_id,
        loan_copy_id,
        other_branch,
        other_branch,
        level,
        'LIBRO',
        2.50,
        0,
        2.50,
        0,
        'ACTIVE',
        0,
        UTC_TIMESTAMP(),
        DATE_ADD(UTC_TIMESTAMP(), INTERVAL ((i MOD 20) + 1) DAY),
        NULL,
        0
      );
    END IF;

    SET i = i + 1;
  END WHILE;

  SET i = 1;
  WHILE i <= 50 DO
    SET r = 1;
    WHILE r <= 10 DO
      SET material_id = CONCAT('mat_lib_', LPAD(i, 4, '0'));
      SET member_id = CONCAT('mbr_reader_', LPAD(r, 2, '0'));
      SET copy_id = CONCAT('copy_lib_', LPAD(i, 4, '0'));
      SET level = ELT(((r - 1) MOD 3) + 1, 'BRONCE', 'PLATA', 'ORO');
      SET rating = 1 + ((i + r) MOD 5);

      IF i = 1 THEN
        SET rating = 5;
        SET review_body = 'miedo lento, no gore, muy recomendable para una noche';
      ELSEIF i = 11 THEN
        SET rating = 2;
        SET review_body = 'poco miedo y un final apresurado para este terror';
      ELSE
        SET review_body = CONCAT(
          'Resena de biblioteca sobre este titulo, lector ',
          r,
          ' y obra ',
          i
        );
      END IF;

      INSERT IGNORE INTO loans (
        id, member_id, copy_id, source_branch_id, target_branch_id, membership_level,
        material_type, base_price, level_adjustment, final_price, shipment_fee, status,
        renewal_count, starts_at, due_at, returned_at, late_fee_amount
      ) VALUES (
        CONCAT('loan_ret_', LPAD(i, 4, '0'), '_', LPAD(r, 2, '0')),
        member_id,
        copy_id,
        'branch_centro',
        'branch_centro',
        level,
        'LIBRO',
        2.50,
        0,
        2.50,
        0,
        'RETURNED',
        0,
        DATE_SUB(UTC_TIMESTAMP(), INTERVAL 40 DAY),
        DATE_SUB(UTC_TIMESTAMP(), INTERVAL 20 DAY),
        DATE_SUB(UTC_TIMESTAMP(), INTERVAL 18 DAY),
        0
      );

      INSERT IGNORE INTO material_reviews (id, material_id, member_id, rating, body)
      VALUES (
        CONCAT('rev_', LPAD(i, 4, '0'), '_', LPAD(r, 2, '0')),
        material_id,
        member_id,
        rating,
        review_body
      );

      SET r = r + 1;
    END WHILE;
    SET i = i + 1;
  END WHILE;
END$$
DELIMITER ;

CALL seed_reader_library();
DROP PROCEDURE IF EXISTS seed_reader_library;
