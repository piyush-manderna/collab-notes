-- Collaborative Notes App Database Schema
-- Compatible with MySQL 8+ and TiDB Cloud Starter (no stored procedures or triggers).

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL DEFAULT 'Untitled Note',
  -- Binary Yjs CRDT state encoded via Y.encodeStateAsUpdate(ydoc)
  ydoc_state LONGBLOB NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notes_owner_id (owner_id),
  CONSTRAINT fk_notes_owner
    FOREIGN KEY (owner_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS note_access (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  note_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  role ENUM('viewer', 'editor') NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_note_access_note_user (note_id, user_id),
  KEY idx_note_access_user_id (user_id),
  CONSTRAINT fk_note_access_note
    FOREIGN KEY (note_id) REFERENCES notes (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_note_access_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS note_versions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  note_id INT UNSIGNED NOT NULL,
  -- Binary Yjs snapshot stored as LONGBLOB so any historical state can be restored
  ydoc_state LONGBLOB NOT NULL,
  created_by INT UNSIGNED NULL,
  label VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_note_versions_note_created (note_id, created_at),
  CONSTRAINT fk_note_versions_note
    FOREIGN KEY (note_id) REFERENCES notes (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_note_versions_user
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
