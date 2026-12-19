import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { count } from 'drizzle-orm';
import * as schema from './schema.ts';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const DB_PATH = path.join(DATA_DIR, 'app.db');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const PRODUCT_UPLOAD_DIR = path.join(UPLOAD_DIR, 'products');
export const CV_UPLOAD_DIR = path.join(UPLOAD_DIR, 'cvs');
export const BACKUP_DIR = path.join(DATA_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(CV_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

export const sqlite = new Database(DB_PATH);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');

export const db = drizzle(sqlite, { schema });

export function initDatabase() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      business_type TEXT NOT NULL CHECK (business_type IN ('grocery', 'wholesale')),
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug_biz ON categories(slug, business_type);
    CREATE INDEX IF NOT EXISTS idx_categories_business_type ON categories(business_type);

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      business_type TEXT NOT NULL CHECK (business_type IN ('grocery', 'wholesale')),
      brand TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL,
      availability TEXT NOT NULL DEFAULT 'in_stock' CHECK (availability IN ('in_stock', 'limited', 'out_of_stock')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_slug_biz ON products(slug, business_type);
    CREATE INDEX IF NOT EXISTS idx_products_business_type ON products(business_type);
    CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_availability ON products(availability);

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      idempotency_key TEXT UNIQUE,
      business_type TEXT NOT NULL CHECK (business_type IN ('grocery', 'wholesale')),
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_address TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      order_status TEXT NOT NULL DEFAULT 'new',
      whatsapp_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_business_type ON orders(business_type);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name_snapshot TEXT NOT NULL,
      unit_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0)
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT 'system',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_events_order_id ON order_events(order_id);

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_number TEXT NOT NULL UNIQUE,
      application_type TEXT NOT NULL CHECK (application_type IN ('career', 'investor', 'wholesale_partner')),
      applicant_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL,
      form_data TEXT NOT NULL,
      cv_file_path TEXT NOT NULL DEFAULT '',
      application_status TEXT NOT NULL DEFAULT 'new',
      internal_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_applications_type ON applications(application_type);
    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(application_status);
    CREATE INDEX IF NOT EXISTS idx_applications_created_at ON applications(created_at);

    CREATE TABLE IF NOT EXISTS company_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL CHECK (platform IN ('facebook', 'tiktok')),
      account_id TEXT NOT NULL,
      account_name TEXT NOT NULL DEFAULT '',
      account_handle TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      access_token_enc TEXT NOT NULL DEFAULT '',
      refresh_token_enc TEXT NOT NULL DEFAULT '',
      token_expires_at TEXT NOT NULL DEFAULT '',
      scope TEXT NOT NULL DEFAULT '',
      auto_sync_enabled INTEGER NOT NULL DEFAULT 1,
      sync_interval_minutes INTEGER NOT NULL DEFAULT 30,
      last_synced_at TEXT NOT NULL DEFAULT '',
      last_sync_error TEXT NOT NULL DEFAULT '',
      auth_status TEXT NOT NULL DEFAULT 'connected',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_social_accounts_platform_acc ON social_accounts(platform, account_id);
    CREATE INDEX IF NOT EXISTS idx_social_accounts_platform_status ON social_accounts(platform, auth_status);

    CREATE TABLE IF NOT EXISTS social_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      social_account_id INTEGER NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
      platform TEXT NOT NULL CHECK (platform IN ('facebook', 'tiktok')),
      platform_video_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      embed_url TEXT NOT NULL DEFAULT '',
      permalink_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL,
      fetched_at TEXT NOT NULL,
      is_visible INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS social_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      social_account_id INTEGER NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
      platform TEXT NOT NULL CHECK (platform IN ('facebook', 'tiktok')),
      sync_type TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL,
      videos_synced INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_social_sync_logs_account_time ON social_sync_logs(social_account_id, finished_at);
    CREATE INDEX IF NOT EXISTS idx_social_sync_logs_finished_at ON social_sync_logs(finished_at);

    CREATE TABLE IF NOT EXISTS social_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      event_key TEXT NOT NULL UNIQUE,
      video_id TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'processed',
      received_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_social_webhook_received ON social_webhook_events(received_at);
  `);

  // Safe incremental migration for pre-existing databases lacking products.is_featured
  const productCols = sqlite.prepare(`PRAGMA table_info(products)`).all() as Array<{ name: string }>;
  if (!productCols.some((c) => c.name === 'is_featured')) {
    sqlite.exec(`ALTER TABLE products ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0`);
  }
  sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured)`);

  // Migrate legacy single-account social_connections + social_videos (if present without social_account_id)
  migrateLegacySocialTables();

  sqlite.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_social_videos_platform_acc_vid ON social_videos(platform, social_account_id, platform_video_id);
    CREATE INDEX IF NOT EXISTS idx_social_videos_account_id ON social_videos(social_account_id);
    CREATE INDEX IF NOT EXISTS idx_social_videos_visible_pub ON social_videos(is_visible, published_at);
    CREATE INDEX IF NOT EXISTS idx_social_videos_featured_order ON social_videos(is_featured, display_order);
  `);

  seedInitialData();
}

function migrateLegacySocialTables() {
  const now = new Date().toISOString();
  const hasLegacyConn = sqlite
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='social_connections'`)
    .get();

  if (hasLegacyConn) {
    const legacyRows = sqlite.prepare(`SELECT * FROM social_connections`).all() as Array<{
      platform: string;
      account_id: string;
      account_name: string;
      access_token_enc: string;
      refresh_token_enc: string;
      token_expires_at: string;
      scope: string;
      auto_sync_enabled: number;
      sync_interval_minutes: number;
      last_synced_at: string;
      last_sync_error: string;
      auth_status: string;
      updated_at: string;
    }>;

    const upsertAcc = sqlite.prepare(
      `INSERT OR IGNORE INTO social_accounts (
         platform, account_id, account_name, access_token_enc, refresh_token_enc,
         token_expires_at, scope, auto_sync_enabled, sync_interval_minutes,
         last_synced_at, last_sync_error, auth_status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const row of legacyRows) {
      if (row.account_id || row.access_token_enc) {
        upsertAcc.run(
          row.platform,
          row.account_id || `legacy-${row.platform}`,
          row.account_name || (row.platform === 'facebook' ? 'Facebook Page' : 'TikTok Account'),
          row.access_token_enc || '',
          row.refresh_token_enc || '',
          row.token_expires_at || '',
          row.scope || '',
          row.auto_sync_enabled ?? 1,
          row.sync_interval_minutes ?? 30,
          row.last_synced_at || '',
          row.last_sync_error || '',
          row.auth_status || 'disconnected',
          row.updated_at || now,
          row.updated_at || now
        );
      }
    }
  }

  const videoCols = sqlite.prepare(`PRAGMA table_info(social_videos)`).all() as Array<{ name: string }>;
  if (!videoCols.some((c) => c.name === 'social_account_id')) {
    sqlite.transaction(() => {
      const legacyVideos = sqlite.prepare(`SELECT * FROM social_videos`).all() as Array<{
        id: number;
        platform: string;
        platform_video_id: string;
        title: string;
        description: string;
        embed_url: string;
        permalink_url: string;
        thumbnail_url: string;
        published_at: string;
        fetched_at: string;
        is_visible: number;
        is_featured: number;
        display_order: number;
        created_at: string;
        updated_at: string;
      }>;

      const ensureAccountForPlatform = (platform: string): number => {
        const existing = sqlite
          .prepare(`SELECT id FROM social_accounts WHERE platform = ? ORDER BY id ASC LIMIT 1`)
          .get(platform) as { id: number } | undefined;
        if (existing) return existing.id;
        const ins = sqlite
          .prepare(
            `INSERT INTO social_accounts (platform, account_id, account_name, auth_status, created_at, updated_at)
             VALUES (?, ?, ?, 'disconnected', ?, ?)`
          )
          .run(platform, `legacy-${platform}`, platform === 'facebook' ? 'Facebook Page' : 'TikTok Account', now, now);
        return Number(ins.lastInsertRowid);
      };

      sqlite.exec(`
        DROP INDEX IF EXISTS idx_social_videos_platform_vid;
        DROP INDEX IF EXISTS idx_social_videos_visible_pub;
        DROP INDEX IF EXISTS idx_social_videos_featured_order;
        CREATE TABLE social_videos_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          social_account_id INTEGER NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
          platform TEXT NOT NULL CHECK (platform IN ('facebook', 'tiktok')),
          platform_video_id TEXT NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '',
          embed_url TEXT NOT NULL DEFAULT '',
          permalink_url TEXT NOT NULL,
          thumbnail_url TEXT NOT NULL DEFAULT '',
          published_at TEXT NOT NULL,
          fetched_at TEXT NOT NULL,
          is_visible INTEGER NOT NULL DEFAULT 1,
          is_featured INTEGER NOT NULL DEFAULT 0,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      const insVid = sqlite.prepare(
        `INSERT INTO social_videos_new (
           id, social_account_id, platform, platform_video_id, title, description,
           embed_url, permalink_url, thumbnail_url, published_at, fetched_at,
           is_visible, is_featured, display_order, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const v of legacyVideos) {
        const accountRowId = ensureAccountForPlatform(v.platform);
        insVid.run(
          v.id,
          accountRowId,
          v.platform,
          v.platform_video_id,
          v.title,
          v.description,
          v.embed_url,
          v.permalink_url,
          v.thumbnail_url,
          v.published_at,
          v.fetched_at,
          v.is_visible,
          v.is_featured,
          v.display_order,
          v.created_at,
          v.updated_at
        );
      }

      sqlite.exec(`
        DROP TABLE social_videos;
        ALTER TABLE social_videos_new RENAME TO social_videos;
      `);
    })();
  }

  if (hasLegacyConn) {
    sqlite.exec(`DROP TABLE IF EXISTS social_connections`);
  }
}

function seedInitialData() {
  const now = new Date().toISOString();

  const defaultSettings: Record<string, string> = {
    company_name: 'সুন্দরবন গ্রোসারি ও পাইকারি বাজার',
    logo_url: '',
    address: 'হাউজ ৪২, রোড ১২, মতিঝিল বাণিজ্যিক এলাকা, ঢাকা-১০০০, বাংলাদেশ',
    phone: '+880 1700-000000 (অফিস সহায়তা)',
    email: 'info@sundarban-trade.example',
    grocery_whatsapp: '',
    wholesale_whatsapp: '',
    job_contact: 'careers@sundarban-trade.example',
    investment_contact: 'invest@sundarban-trade.example',
    partnership_contact: 'wholesale@sundarban-trade.example',
    facebook_url: '',
    instagram_url: '',
    linkedin_url: '',
    tiktok_url: '',
    about_intro:
      'সুন্দরবন গ্রোসারি ও পাইকারি বাজার বাংলাদেশের পারিবারিক দৈনন্দিন বাজার এবং ব্যবসায়িক পাইকারি সরবরাহের একটি বিশ্বস্ত সমন্বিত বাণিজ্যিক প্রতিষ্ঠান। আমরা সরাসরি উৎপাদক ও আমদানিকারকের কাছ থেকে মানসম্মত খাদ্যপণ্য সংগ্রহ করে খুচরা ক্রেতা এবং ব্যবসায়ীদের কাছে পৌঁছে দিই।',
    about_history:
      'একটি পারিবারিক খাদ্যপণ্য সরবরাহ উদ্যোগ হিসেবে যাত্রা শুরু করে আজ আমরা দুটি স্বতন্ত্র বিভাগে পরিচালিত হচ্ছি—দৈনন্দিন ক্রেতাদের জন্য আধুনিক আলিমেন্টারি গ্রোসারি সুপার শপ এবং দোকানদার, রেস্তোরাঁ ও কর্পোরেট প্রতিষ্ঠানের জন্য বৃহৎ পাইকারি ডিস্ট্রিবিউশন নেটওয়ার্ক।',
    about_mission:
      'খুচরা ও পাইকারি পর্যায়ে ভেজালমুক্ত, সতেজ ও নির্ভরযোগ্য খাদ্যপণ্য সহজলভ্য করা এবং সরাসরি ব্যক্তিগত যোগাযোগের মাধ্যমে স্বচ্ছ ও আন্তরিক সেবা নিশ্চিত করা।',
    about_vision:
      'দেশের প্রতিটি পরিবার এবং খুচরা ব্যবসায়ীর কাছে দ্রুততম ও সবচেয়ে বিশ্বস্ত খাদ্য সরবরাহ অংশীদার হিসেবে প্রতিষ্ঠিত হওয়া।',
    about_grocery:
      'আমাদের গ্রোসারি সুপার শপ থেকে পরিবারের দৈনন্দিন প্রয়োজনীয় চাল, ডাল, খাঁটি সরিষা ও সয়াবিন তেল, মসলা, দুগ্ধজাত পণ্য, চা, মধু এবং তাজা ভোগ্যপণ্য সহজেই বাছাই করুন।',
    about_wholesale:
      'আমাদের হোলসেল বিভাগে মুদি দোকান, সুপার স্টোর, হোটেল, রেস্তোরাঁ এবং প্রাতিষ্ঠানিক ক্রেতাদের জন্য বস্তা ও কার্টনভিত্তিক বাল্ক পণ্য সরবরাহ করা হয়।',
    about_why_us:
      '১০০% বাছাইকৃত ও মাননিয়ন্ত্রিত পণ্য, সরাসরি ম্যানেজারের সাথে হোয়াটসঅ্যাপে আলোচনা করে ন্যায্য দর নির্ধারণের সুবিধা, নির্ধারিত সময়ে ডেলিভারি এবং দীর্ঘমেয়াদী ব্যবসায়িক আস্থা।',
  };

  const insertSetting = sqlite.prepare(
    `INSERT OR IGNORE INTO company_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)`
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v, now);
  }

  const [{ value: categoryCount }] = db.select({ value: count() }).from(schema.categories).all();
  if (categoryCount > 0) {
    // Ensure pre-existing DB has initial featured products if none are marked featured yet
    const featuredRow = sqlite.prepare(`SELECT COUNT(*) as cnt FROM products WHERE is_featured = 1`).get() as { cnt: number };
    if (featuredRow.cnt === 0) {
      sqlite.exec(`
        UPDATE products SET is_featured = 1
        WHERE id IN (
          SELECT id FROM products WHERE business_type = 'grocery' ORDER BY id ASC LIMIT 4
        ) OR id IN (
          SELECT id FROM products WHERE business_type = 'wholesale' ORDER BY id ASC LIMIT 4
        );
      `);
    }
    return;
  }

  const insertCategory = sqlite.prepare(
    `INSERT INTO categories (name, slug, business_type, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  );

  // Grocery categories
  const gRice = Number(insertCategory.run('চাল ও শস্যদানা', 'rice-grains', 'grocery', 'প্রিমিয়াম মিনিকেট, বাসমতি ও দেশি চাল', 1, now).lastInsertRowid);
  const gOilSpice = Number(insertCategory.run('তেল ও মসলা', 'oil-spices', 'grocery', 'খাঁটি ভোজ্য তেল ও বাছাইকৃত মসলা', 2, now).lastInsertRowid);
  const gDairy = Number(insertCategory.run('দুগ্ধজাত ও পানীয়', 'dairy-beverages', 'grocery', 'দুধ, ঘি, মধু ও প্রিমিয়াম চা', 3, now).lastInsertRowid);
  const gDaily = Number(insertCategory.run('নিত্যপ্রয়োজনীয় বাজার', 'daily-essentials', 'grocery', 'আটা, ডাল, চিনি ও দৈনন্দিন পণ্য', 4, now).lastInsertRowid);

  // Wholesale categories
  const wGrains = Number(insertCategory.run('বাল্ক চাল ও আটা (বস্তা)', 'bulk-grains', 'wholesale', '২৫ কেজি ও ৫০ কেজি বস্তা সরবরাহ', 1, now).lastInsertRowid);
  const wOil = Number(insertCategory.run('পাইকারি ভোজ্য তেল (জার ও ড্রাম)', 'bulk-oil', 'wholesale', '৫ লিটার, ১৮ লিটার ও ড্রাম প্যাক', 2, now).lastInsertRowid);
  const wSpices = Number(insertCategory.run('হোলসেল মসলা ও ডাল', 'bulk-spices', 'wholesale', 'হোটেল ও দোকানের জন্য পাইকারি প্যাক', 3, now).lastInsertRowid);
  const wBeverage = Number(insertCategory.run('পানীয় ও কার্টন পণ্য', 'bulk-beverages', 'wholesale', 'বাল্ক কার্টন ও কেস সরবরাহ', 4, now).lastInsertRowid);

  const insertProduct = sqlite.prepare(
    `INSERT INTO products (name, slug, description, image, category_id, business_type, brand, unit, availability, is_featured, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const IMG_RICE = '/src/assets/images/cat_rice_grains_1797509645835.jpg';
  const IMG_SPICE = '/src/assets/images/cat_spices_oil_1797509646694.jpg';
  const IMG_DAIRY = '/src/assets/images/cat_dairy_snacks_1797509645401.jpg';
  const IMG_BULK = '/src/assets/images/cat_bulk_beverages_1797509645541.jpg';

  const groceryProducts: Array<[string, string, string, string, number, string, string, string, string, number]> = [
    ['প্রিমিয়াম মিনিকেট চাল', 'premium-miniket-rice', 'উত্তরবঙ্গের বাছাইকৃত সরু ও ঝরঝরে মিনিকেট চাল, দৈনন্দিন ভাতের জন্য সেরা।', IMG_RICE, gRice, 'grocery', 'সুন্দরবন গোল্ড', '৫ কেজি প্যাক', 'in_stock', 1],
    ['অ্যারোমেটিক লং-গ্রেইন বাসমতি চাল', 'aromatic-basmati-rice', 'বিরিয়ানি ও পোলাওয়ের জন্য সুগন্ধি লম্বা দানার বাসমতি চাল।', IMG_RICE, gRice, 'grocery', 'রয়্যাল হারভেস্ট', '২ কেজি প্যাক', 'in_stock', 0],
    ['খাঁটি ঘানি ভাঙা সরিষার তেল', 'pure-mustard-oil', 'দেশি কালো সরিষা থেকে তৈরি শতভাগ বিশুদ্ধ ও ঝাঁঝালো সরিষার তেল।', IMG_SPICE, gOilSpice, 'grocery', 'পল্লী স্বাদ', '১ লিটার বোতল', 'in_stock', 1],
    ['প্রিমিয়াম সয়াবিন ও ভোজ্য তেল', 'premium-cooking-oil', 'হালকা ও বিশুদ্ধ দৈনন্দিন রান্নার তেল, ভিটামিন এ সমৃদ্ধ।', IMG_SPICE, gOilSpice, 'grocery', 'গোল্ডেন ড্রপ', '২ লিটার বোতল', 'in_stock', 0],
    ['আস্ত হলুদ, এলাচ ও দারুচিনি মসলা সেট', 'whole-spices-pack', 'বাগানের তাজা ও বাছাইকৃত আস্ত মসলার সিল করা পরিবার প্যাক।', IMG_SPICE, gOilSpice, 'grocery', 'স্পাইস ক্রাফট', '৫০০ গ্রাম কম্বো', 'in_stock', 1],
    ['খাঁটি গাওয়া ঘি', 'cultured-cow-ghee', 'দেশি গরুর দুধের সর থেকে তৈরি সুগন্ধি দানাদার গাওয়া ঘি।', IMG_DAIRY, gDairy, 'grocery', 'গোল্ডেন হারভেস্ট', '৩৫০ গ্রাম জার', 'in_stock', 1],
    ['সুন্দরবনের প্রাকৃতিক মধু', 'wildflower-honey', 'অপরিশোধিত ও খাঁটি বুনো ফুলের মধু, ল্যাব টেস্টেড।', IMG_DAIRY, gDairy, 'grocery', 'মেডো ব্লুম', '৪০০ গ্রাম জার', 'limited', 0],
    ['সিলন রিজার্ভ ব্ল্যাক টি', 'ceylon-black-tea', 'কড়া লিকার ও মনমাতানো সুবাসের প্রিমিয়াম চা পাতা।', IMG_DAIRY, gDairy, 'grocery', 'সিলন রিজার্ভ', '২০০ গ্রাম টিন', 'in_stock', 0],
    ['দেশি মসুর ডাল (পরিষ্কার)', 'deshi-masoor-dal', 'ধুলোবালি মুক্ত বাছাইকৃত ছোট দানার দেশি মসুর ডাল।', IMG_RICE, gDaily, 'grocery', 'সুন্দরবন গোল্ড', '১ কেজি প্যাক', 'in_stock', 0],
  ];

  for (const p of groceryProducts) {
    insertProduct.run(...p, now, now);
  }

  const wholesaleProducts: Array<[string, string, string, string, number, string, string, string, string, number]> = [
    ['পাইকারি মিনিকেট চাল (বস্তা)', 'wholesale-miniket-50kg', 'মুদি দোকান ও রেস্তোরাঁর জন্য ৫০ কেজি সেলাইকৃত বস্তায় প্রিমিয়াম মিনিকেট চাল।', IMG_RICE, wGrains, 'wholesale', 'সুন্দরবন এগ্রো', '৫০ কেজি বস্তা', 'in_stock', 1],
    ['বেকারস প্রাইড অল-পারপাস ময়দা', 'wholesale-all-purpose-flour-25kg', 'বেকারি, হোটেল ও পাইকারি দোকানের জন্য উচ্চ প্রোটিনযুক্ত ময়দা।', IMG_BULK, wGrains, 'wholesale', 'বেকারস প্রাইড', '২৫ কেজি বস্তা', 'in_stock', 0],
    ['পাইকারি বাসমতি চাল (বাণিজ্যিক বস্তা)', 'wholesale-basmati-25kg', 'ক্যাটারিং ও বিরিয়ানি হাউজের জন্য গ্রেড-এ লং-গ্রেইন বাসমতি।', IMG_RICE, wGrains, 'wholesale', 'রয়্যাল হারভেস্ট', '২৫ কেজি বস্তা', 'in_stock', 1],
    ['হারভেস্ট গোল্ড ভোজ্য তেল (৫ লিটার কার্টন)', 'wholesale-oil-5l-case', 'খুচরা দোকান ও ক্যাটারিংয়ের জন্য ৪x৫ লিটার টিন/ক্যানের কার্টন।', IMG_BULK, wOil, 'wholesale', 'হারভেস্ট গোল্ড', '৪ x ৫ লিটার কার্টন', 'in_stock', 1],
    ['বাণিজ্যিক সরিষার তেল (পাইকারি ক্যান)', 'wholesale-mustard-oil-18l', 'হোটেল ও পরিবেশকদের জন্য ১৮ লিটারের সিল করা বাণিজ্যিক ক্যান।', IMG_SPICE, wOil, 'wholesale', 'পল্লী স্বাদ', '১৮ লিটার ক্যান', 'in_stock', 0],
    ['পাইকারি আস্ত এলাচ ও মসলা বস্তা', 'wholesale-spices-bulk', 'মসলা ব্যবসায়ী ও রেস্তোরাঁর জন্য ৫ কেজি ভ্যাকুয়াম/বাল্ক প্যাক।', IMG_SPICE, wSpices, 'wholesale', 'স্পাইস ক্রাফট', '৫ কেজি কার্টন', 'limited', 0],
    ['ফ্রেশ হারভেস্ট আপেল জুস ও পানীয় কেস', 'wholesale-juice-carton', 'সুপার শপ ও ডিস্ট্রিবিউটরদের জন্য ১০x১ লিটার মাস্টার কার্টন।', IMG_BULK, wBeverage, 'wholesale', 'ফ্রেশ হারভেস্ট', '১০ x ১ লিটার কেস', 'in_stock', 1],
    ['পাইকারি প্রিমিয়াম চা পাতা (বাল্ক কার্টন)', 'wholesale-tea-bulk', 'টি স্টল, অফিস ও রিটেইল প্যাকেজিংয়ের জন্য ২০ কেজি মাস্টার কার্টন।', IMG_DAIRY, wBeverage, 'wholesale', 'সিলন রিজার্ভ', '২০ কেজি কার্টন', 'in_stock', 0],
  ];

  for (const p of wholesaleProducts) {
    insertProduct.run(...p, now, now);
  }
}
