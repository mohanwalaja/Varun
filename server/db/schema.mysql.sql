-- ASTRO SIVAM Marketing Studio — MySQL schema (MySQL 8 / MariaDB 10.6+)
-- Charset utf8mb4 for Tamil / Hindi text in prompts and captions.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id VARCHAR(120) PRIMARY KEY,
  applied_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  name VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','editor','viewer') NOT NULL DEFAULT 'editor',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_agent VARCHAR(255) NULL,
  ip VARCHAR(64) NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  `key` VARCHAR(120) PRIMARY KEY,
  value MEDIUMTEXT NULL,
  is_secret TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Brand identity (logo, palette, typography, contact details)
CREATE TABLE IF NOT EXISTS brand_profile (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  brand_name VARCHAR(190) NOT NULL,
  tagline VARCHAR(255) NULL,
  website VARCHAR(255) NOT NULL,
  logo_path VARCHAR(500) NULL,
  logo_alt_path VARCHAR(500) NULL,
  logo_source_url VARCHAR(500) NULL,
  logo_sha256 CHAR(64) NULL,
  primary_color VARCHAR(16) NULL,
  secondary_color VARCHAR(16) NULL,
  accent_color VARCHAR(16) NULL,
  ink_color VARCHAR(16) NULL,
  paper_color VARCHAR(16) NULL,
  heading_font VARCHAR(120) NULL,
  body_font VARCHAR(120) NULL,
  email VARCHAR(190) NULL,
  phone VARCHAR(64) NULL,
  address TEXT NULL,
  facebook_url VARCHAR(255) NULL,
  instagram_url VARCHAR(255) NULL,
  registration_info VARCHAR(255) NULL,
  source_of_truth VARCHAR(255) NULL,
  updated_at DATETIME NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Services imported from astrosivam.com
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  name VARCHAR(190) NOT NULL,
  short_name VARCHAR(120) NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'report',
  eyebrow VARCHAR(190) NULL,
  summary TEXT NULL,
  description MEDIUMTEXT NULL,
  features TEXT NULL,            -- JSON array
  benefits TEXT NULL,            -- JSON array
  price_label VARCHAR(120) NULL,
  price_usd DECIMAL(10,2) NULL,
  price_inr DECIMAL(10,2) NULL,
  plans TEXT NULL,               -- JSON array [{name, price_usd, price_inr, pages, notes}]
  service_url VARCHAR(255) NOT NULL,
  cta VARCHAR(190) NULL,
  promo VARCHAR(190) NULL,       -- e.g. "First order FREE (Beta)"
  keywords TEXT NULL,            -- JSON array
  hashtags TEXT NULL,            -- JSON array
  marketing_angles TEXT NULL,    -- JSON array of advertising concepts
  image_url VARCHAR(500) NULL,
  source_url VARCHAR(255) NULL,
  source_hash CHAR(64) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_free TINYINT(1) NOT NULL DEFAULT 0,
  imported_at DATETIME NULL,
  updated_at DATETIME NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Festivals and special days (Indian, regional, international)
CREATE TABLE IF NOT EXISTS festivals (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE,
  name VARCHAR(190) NOT NULL,
  local_name VARCHAR(190) NULL,
  kind VARCHAR(40) NOT NULL DEFAULT 'indian',  -- indian | tamil | international | observance | custom
  region VARCHAR(80) NULL,                     -- Tamil Nadu, Pan India, Global...
  month INT NOT NULL,                          -- 1-12 (primary month, for recurring cards)
  day INT NULL,
  calendar_date DATE NULL,                     -- exact date when known/verified (current cycle)
  date_rule VARCHAR(255) NULL,                 -- human readable rule when lunar
  is_lunar TINYINT(1) NOT NULL DEFAULT 0,
  is_floating TINYINT(1) NOT NULL DEFAULT 0,
  description TEXT NULL,
  greetings TEXT NULL,                         -- JSON array
  themes TEXT NULL,                            -- JSON array of creative themes
  hashtags TEXT NULL,                          -- JSON array
  palette TEXT NULL,                           -- JSON array of hex colours
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  verified_by VARCHAR(190) NULL,
  verified_at DATETIME NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Year-specific verified dates (regional variation, admin corrections)
CREATE TABLE IF NOT EXISTS festival_dates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  festival_id INT UNSIGNED NOT NULL,
  year INT NOT NULL,
  calendar_date DATE NOT NULL,
  region VARCHAR(80) NULL,
  note VARCHAR(255) NULL,
  source VARCHAR(190) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_fdates_festival FOREIGN KEY (festival_id) REFERENCES festivals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The 50-style design system: families + concepts
CREATE TABLE IF NOT EXISTS design_styles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  family VARCHAR(120) NOT NULL,
  family_order INT NOT NULL DEFAULT 0,
  concept_no INT NOT NULL,
  name VARCHAR(190) NOT NULL,
  description TEXT NULL,
  spec TEXT NULL,                -- JSON renderer spec (layout, palette, type, decor)
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Uploaded/generated imagery (brand assets, AI art, backgrounds)
CREATE TABLE IF NOT EXISTS media (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(40) NOT NULL DEFAULT 'image',
  filename VARCHAR(255) NOT NULL,
  path VARCHAR(500) NOT NULL,
  mime VARCHAR(80) NULL,
  bytes INT NOT NULL DEFAULT 0,
  width INT NULL,
  height INT NULL,
  sha256 CHAR(64) NULL,
  prompt TEXT NULL,
  provider VARCHAR(60) NULL,
  occasion_type VARCHAR(40) NULL,
  occasion_id INT NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Generated posters (canvas scene JSON + flattened render)
CREATE TABLE IF NOT EXISTS poster_assets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(190) NOT NULL,
  occasion_type VARCHAR(40) NOT NULL,   -- service | festival | special | custom
  occasion_id INT NULL,
  occasion_name VARCHAR(190) NULL,
  style_slug VARCHAR(120) NOT NULL,
  style_name VARCHAR(190) NULL,
  format VARCHAR(40) NOT NULL DEFAULT 'ig_portrait',
  width INT NOT NULL,
  height INT NOT NULL,
  scene TEXT NOT NULL,                  -- JSON editable scene
  preview_path VARCHAR(500) NULL,
  background_path VARCHAR(500) NULL,
  export_path VARCHAR(500) NULL,
  campaign_id INT UNSIGNED NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaigns (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  objective VARCHAR(190) NULL,
  service_ids TEXT NULL,   -- JSON array
  festival_ids TEXT NULL,  -- JSON array
  special_ids TEXT NULL,   -- JSON array
  status VARCHAR(40) NOT NULL DEFAULT 'draft',
  start_date DATE NULL,
  end_date DATE NULL,
  notes TEXT NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaign_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT UNSIGNED NOT NULL,
  poster_id INT UNSIGNED NULL,
  occasion_type VARCHAR(40) NULL,
  occasion_id INT NULL,
  occasion_name VARCHAR(190) NULL,
  caption TEXT NULL,
  hashtags TEXT NULL,       -- JSON array
  status VARCHAR(40) NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL,
  CONSTRAINT fk_items_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Captions generated by AI (kept for reuse / avoiding repetition)
CREATE TABLE IF NOT EXISTS captions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  occasion_type VARCHAR(40) NOT NULL,
  occasion_id INT NULL,
  occasion_name VARCHAR(190) NULL,
  style_slug VARCHAR(120) NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  facebook TEXT NULL,
  instagram TEXT NULL,
  short_form TEXT NULL,
  long_form TEXT NULL,
  headline VARCHAR(255) NULL,
  hashtags TEXT NULL,   -- JSON array
  link VARCHAR(255) NULL,
  provider VARCHAR(60) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Connected Meta accounts
CREATE TABLE IF NOT EXISTS social_accounts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  platform VARCHAR(20) NOT NULL,          -- facebook | instagram
  platform_account_id VARCHAR(120) NOT NULL,
  name VARCHAR(190) NOT NULL,
  username VARCHAR(190) NULL,
  page_id VARCHAR(120) NULL,
  ig_user_id VARCHAR(120) NULL,
  account_type VARCHAR(60) NULL,
  avatar_url VARCHAR(500) NULL,
  access_token_encrypted TEXT NULL,
  token_expires_at DATETIME NULL,
  scopes TEXT NULL,
  is_connected TINYINT(1) NOT NULL DEFAULT 1,
  last_checked_at DATETIME NULL,
  last_error VARCHAR(500) NULL,
  connected_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL,
  UNIQUE KEY uq_social_account (platform, platform_account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Scheduling + publishing queue (single source of truth for a post)
CREATE TABLE IF NOT EXISTS social_posts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  poster_id INT UNSIGNED NULL,
  campaign_id INT UNSIGNED NULL,
  caption_id INT UNSIGNED NULL,
  title VARCHAR(190) NULL,
  caption_facebook TEXT NULL,
  caption_instagram TEXT NULL,
  hashtags TEXT NULL,            -- JSON array
  link VARCHAR(255) NULL,
  platforms TEXT NOT NULL,       -- JSON array: ["facebook","instagram"]
  posting_mode VARCHAR(20) NOT NULL DEFAULT 'publish', -- publish | schedule
  scheduled_at DATETIME NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft', -- draft|scheduled|publishing|published|partial|failed|cancelled
  dedupe_key CHAR(64) NULL,
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  published_at DATETIME NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL,
  UNIQUE KEY uq_post_dedupe (dedupe_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per platform result of a post
CREATE TABLE IF NOT EXISTS post_targets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id INT UNSIGNED NOT NULL,
  platform VARCHAR(20) NOT NULL,
  social_account_id INT UNSIGNED NULL,
  remote_id VARCHAR(190) NULL,
  remote_url VARCHAR(500) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending|published|failed|skipped
  error_code VARCHAR(80) NULL,
  error_message TEXT NULL,
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NULL,
  CONSTRAINT fk_target_post FOREIGN KEY (post_id) REFERENCES social_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Metrics returned by the platforms (never invented)
CREATE TABLE IF NOT EXISTS post_analytics (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_target_id INT UNSIGNED NOT NULL,
  platform VARCHAR(20) NOT NULL,
  metric VARCHAR(60) NOT NULL,
  value BIGINT NOT NULL DEFAULT 0,
  captured_at DATETIME NOT NULL,
  available TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_metric_target FOREIGN KEY (post_target_id) REFERENCES post_targets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_log (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  level VARCHAR(20) NOT NULL DEFAULT 'info',
  actor_id INT UNSIGNED NULL,
  action VARCHAR(120) NOT NULL,
  detail TEXT NULL,
  ip VARCHAR(64) NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS import_runs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source VARCHAR(255) NOT NULL,
  status VARCHAR(30) NOT NULL,
  mode VARCHAR(30) NOT NULL DEFAULT 'auto',
  services_found INT NOT NULL DEFAULT 0,
  services_updated INT NOT NULL DEFAULT 0,
  logo_status VARCHAR(60) NULL,
  report TEXT NULL,
  started_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  created_by INT UNSIGNED NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
