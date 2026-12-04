-- ======================================================================
-- StadiEcon - demo data
-- Run after schema.sql:  npm run db:seed
-- Safe to re-run: every INSERT uses a fixed id and is skipped if present.
-- ======================================================================

USE stadiecon;

-- ---------------------------------------------------------------- users
INSERT INTO users (id, name, email, password_hash, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Achieng Odera',   'athlete.achieng@example.com', '$2a$10$CInUf1gCoDhcze9NwbIFFeCkZ2IZ1nH9.KKZvTtKmTne9MMTE4gmy', 'athlete'),
  ('22222222-2222-4222-8222-222222222222', 'Brian Kipchumba', 'athlete.brian@example.com',   '$2a$10$CInUf1gCoDhcze9NwbIFFeCkZ2IZ1nH9.KKZvTtKmTne9MMTE4gmy', 'athlete'),
  ('33333333-3333-4333-8333-333333333333', 'RunFast Kenya',   'brand.runfast@example.com',    '$2a$10$CInUf1gCoDhcze9NwbIFFeCkZ2IZ1nH9.KKZvTtKmTne9MMTE4gmy', 'brand')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  password_hash = VALUES(password_hash),
  role = VALUES(role);

-- ----------------------------------------------------------- profiles
INSERT IGNORE INTO athlete_profiles (id, user_id, bio, discipline, location, pb, verified) VALUES
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '800m runner. National record holder in the 1500m heats.', 'Middle Distance', 'Kisumu', '1:58.4 (800m)', 1),
  ('a2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'Marathoner with two consecutive sub-2:10 finishes.', 'Long Distance', 'Eldoret', '2:09:12 (marathon)', 1);

INSERT IGNORE INTO brand_profiles (id, user_id, company_name, industry, website, bio) VALUES
  ('b3333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'RunFast Kenya', 'Sportswear', 'https://runfast.example.com', 'Locally made running gear.');

-- ------------------------------------------------------------- devices
INSERT IGNORE INTO devices (id, name, category, price_cents, description, specs_json, in_stock) VALUES
  ('d1111111-1111-4111-8111-111111111111', 'StrideSense Pro',      'Tracker',    2490000, 'GPS + optical heart-rate tracker with 14-day battery.', '{"battery_days":14,"water_rating":"IP67","weight_g":32}', 1),
  ('d2222222-2222-4222-8222-222222222222', 'StrideSense Lite',     'Tracker',    1290000, 'Lightweight GPS tracker for daily training.', '{"battery_days":7,"water_rating":"IP65","weight_g":21}', 1),
  ('d3333333-3333-4333-8333-333333333333', 'PaceBand X',           'Wearable',   1850000, 'Wrist band with live pace and cadence alerts.', '{"display":"AMOLED","battery_days":10}', 0),
  ('d4444444-4444-4444-8444-444444444444', 'StrideSense Strap',    'Accessory',   450000, 'Chest strap for lab-grade heart-rate accuracy.', '{"connectivity":"ANT+ / BLE","weight_g":18}', 1);

-- ------------------------------------------------------------ pairings
INSERT IGNORE INTO device_pairings (id, device_id, athlete_id, pairing_code) VALUES
  ('c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'STRIDE-ACHIENG-01');

-- -------------------------------------------------- performance data
INSERT IGNORE INTO performance_sessions (id, athlete_id, device_id, session_type, duration_sec, distance_m, avg_pace_sec, avg_hr_bpm, calories, raw_payload) VALUES
  ('p1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'interval',  5400, 9600, 262, 168, 720, '{"workout":"5x800m"}'),
  ('p2222222-2222-4222-8222-222222222222', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'tempo',     4200, 7000, 244, 155, 540, '{"workout":"3km tempo"}'),
  ('p3333333-3333-4333-8333-333333333333', 'a2222222-2222-4222-8222-222222222222', 'd2222222-2222-4222-8222-222222222222', 'long_run', 10800, 21000, 305, 142, 1800, '{"workout":"21km long run"}');

-- ------------------------------------------------ sponsorship offers
INSERT IGNORE INTO sponsorship_offers (id, brand_id, athlete_id, amount_kes, status, message) VALUES
  ('s1111111-1111-4111-8111-111111111111', 'b3333333-3333-4333-8333-333333333333', 'a1111111-1111-4111-8111-111111111111', 250000, 'pending', 'Monthly kit + race stipend for the coming season.'),
  ('s2222222-2222-4222-8222-222222222222', 'b3333333-3333-4333-8333-333333333333', 'a2222222-2222-4222-8222-222222222222', 180000, 'accepted', 'Long-run sponsorship for the marathon block.');
