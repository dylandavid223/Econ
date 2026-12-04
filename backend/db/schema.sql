-- =====================================================================
-- StadiEcon — Database schema
-- Target: TiDB Cloud Serverless (MySQL compatible) or any MySQL 8+ DB.
-- Run this in your TiDB Cloud SQL Editor (or mysql client) once.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS stadiecon
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE stadiecon;

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(36)  NOT NULL PRIMARY KEY,
  name          VARCHAR(255) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(16)  NOT NULL DEFAULT 'athlete',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- athlete_profiles (1:1 with users where role = 'athlete')
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS athlete_profiles (
  id         VARCHAR(36)  NOT NULL PRIMARY KEY,
  user_id    VARCHAR(36)  NOT NULL UNIQUE,
  bio        TEXT,
  discipline VARCHAR(100),
  location   VARCHAR(120),
  pb         VARCHAR(50),
  verified   TINYINT(1)   NOT NULL DEFAULT 0,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_athlete_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- brand_profiles (1:1 with users where role = 'brand')
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS brand_profiles (
  id           VARCHAR(36)  NOT NULL PRIMARY KEY,
  user_id      VARCHAR(36)  NOT NULL UNIQUE,
  company_name VARCHAR(255),
  industry     VARCHAR(100),
  website      VARCHAR(255),
  bio          TEXT,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_brand_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- devices (IoT wearables sold in the marketplace)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS devices (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  category    VARCHAR(100),
  price_cents INT          NOT NULL DEFAULT 0,
  description TEXT,
  specs_json  JSON,
  in_stock    TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- device_pairings (links a sold device to an athlete's profile)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS device_pairings (
  id           VARCHAR(36)  NOT NULL PRIMARY KEY,
  device_id    VARCHAR(36)  NOT NULL,
  athlete_id   VARCHAR(36)  NOT NULL,
  pairing_code VARCHAR(32)  NOT NULL UNIQUE,
  paired_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pairing_device
    FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
  CONSTRAINT fk_pairing_athlete
    FOREIGN KEY (athlete_id) REFERENCES athlete_profiles(id) ON DELETE CASCADE,
  INDEX idx_pairings_athlete (athlete_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- performance_sessions (training / race data streamed by IoT devices)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS performance_sessions (
  id              VARCHAR(36)  NOT NULL PRIMARY KEY,
  athlete_id      VARCHAR(36)  NOT NULL,
  device_id       VARCHAR(36),
  session_type    VARCHAR(32),
  started_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  duration_sec    INT,
  distance_m      INT,
  avg_pace_sec    INT,
  avg_hr_bpm      INT,
  calories        INT,
  raw_payload     JSON,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_perf_athlete
    FOREIGN KEY (athlete_id) REFERENCES athlete_profiles(id) ON DELETE CASCADE,
  INDEX idx_perf_athlete_time (athlete_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- sponsorship_offers (brand → athlete)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sponsorship_offers (
  id           VARCHAR(36)  NOT NULL PRIMARY KEY,
  brand_id     VARCHAR(36)  NOT NULL,
  athlete_id   VARCHAR(36)  NOT NULL,
  amount_kes   INT          NOT NULL DEFAULT 0,
  status       VARCHAR(16)  NOT NULL DEFAULT 'pending',
  message      TEXT,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_offer_brand
    FOREIGN KEY (brand_id) REFERENCES brand_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_offer_athlete
    FOREIGN KEY (athlete_id) REFERENCES athlete_profiles(id) ON DELETE CASCADE,
  INDEX idx_offers_athlete (athlete_id),
  INDEX idx_offers_brand (brand_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
