import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const admins = sqliteTable('admins', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  email: text('email').notNull().default(''),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('admin'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    businessType: text('business_type').notNull(), // 'grocery' | 'wholesale'
    description: text('description').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_categories_slug_biz').on(table.slug, table.businessType),
    index('idx_categories_business_type').on(table.businessType),
  ]
);

export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description').notNull().default(''),
    image: text('image').notNull().default(''),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    businessType: text('business_type').notNull(), // 'grocery' | 'wholesale'
    brand: text('brand').notNull().default(''),
    unit: text('unit').notNull(),
    availability: text('availability').notNull().default('in_stock'), // 'in_stock' | 'limited' | 'out_of_stock'
    isFeatured: integer('is_featured').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_products_slug_biz').on(table.slug, table.businessType),
    index('idx_products_business_type').on(table.businessType),
    index('idx_products_category_id').on(table.categoryId),
    index('idx_products_availability').on(table.availability),
    index('idx_products_featured').on(table.isFeatured),
  ]
);

export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderNumber: text('order_number').notNull().unique(),
    idempotencyKey: text('idempotency_key').unique(),
    businessType: text('business_type').notNull(), // 'grocery' | 'wholesale'
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    customerAddress: text('customer_address').notNull(),
    notes: text('notes').notNull().default(''),
    orderStatus: text('order_status').notNull().default('new'), // 'new' | 'contacted' | 'confirmed' | 'completed' | 'cancelled'
    whatsappUrl: text('whatsapp_url').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_orders_business_type').on(table.businessType),
    index('idx_orders_status').on(table.orderStatus),
    index('idx_orders_created_at').on(table.createdAt),
  ]
);

export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    productNameSnapshot: text('product_name_snapshot').notNull(),
    unitSnapshot: text('unit_snapshot').notNull(),
    quantity: integer('quantity').notNull(),
  },
  (table) => [index('idx_order_items_order_id').on(table.orderId)]
);

export const orderEvents = sqliteTable(
  'order_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    eventType: text('event_type').notNull(),
    actor: text('actor').notNull().default('system'),
    note: text('note').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_order_events_order_id').on(table.orderId)]
);

export const applications = sqliteTable(
  'applications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    applicationNumber: text('application_number').notNull().unique(),
    applicationType: text('application_type').notNull(), // 'career' | 'investor' | 'wholesale_partner'
    applicantName: text('applicant_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull().default(''),
    address: text('address').notNull(),
    formData: text('form_data').notNull(), // JSON string
    cvFilePath: text('cv_file_path').notNull().default(''),
    applicationStatus: text('application_status').notNull().default('new'),
    internalNotes: text('internal_notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_applications_type').on(table.applicationType),
    index('idx_applications_status').on(table.applicationStatus),
    index('idx_applications_created_at').on(table.createdAt),
  ]
);

export const companySettings = sqliteTable('company_settings', {
  settingKey: text('setting_key').primaryKey(),
  settingValue: text('setting_value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const socialAccounts = sqliteTable(
  'social_accounts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    platform: text('platform').notNull(), // 'facebook' | 'tiktok'
    accountId: text('account_id').notNull(), // Facebook Page ID or TikTok open_id
    accountName: text('account_name').notNull().default(''),
    accountHandle: text('account_handle').notNull().default(''),
    avatarUrl: text('avatar_url').notNull().default(''),
    accessTokenEnc: text('access_token_enc').notNull().default(''),
    refreshTokenEnc: text('refresh_token_enc').notNull().default(''),
    tokenExpiresAt: text('token_expires_at').notNull().default(''),
    scope: text('scope').notNull().default(''),
    autoSyncEnabled: integer('auto_sync_enabled').notNull().default(1),
    syncIntervalMinutes: integer('sync_interval_minutes').notNull().default(30),
    lastSyncedAt: text('last_synced_at').notNull().default(''),
    lastSyncError: text('last_sync_error').notNull().default(''),
    authStatus: text('auth_status').notNull().default('connected'), // 'connected' | 'expired' | 'disconnected' | 'error'
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_social_accounts_platform_acc').on(table.platform, table.accountId),
    index('idx_social_accounts_platform_status').on(table.platform, table.authStatus),
  ]
);

export const socialVideos = sqliteTable(
  'social_videos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    socialAccountId: integer('social_account_id')
      .notNull()
      .references(() => socialAccounts.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(), // 'facebook' | 'tiktok'
    platformVideoId: text('platform_video_id').notNull(),
    title: text('title').notNull().default(''),
    description: text('description').notNull().default(''),
    embedUrl: text('embed_url').notNull().default(''),
    permalinkUrl: text('permalink_url').notNull(),
    thumbnailUrl: text('thumbnail_url').notNull().default(''),
    publishedAt: text('published_at').notNull(),
    fetchedAt: text('fetched_at').notNull(),
    isVisible: integer('is_visible').notNull().default(1),
    isFeatured: integer('is_featured').notNull().default(0),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_social_videos_platform_acc_vid').on(
      table.platform,
      table.socialAccountId,
      table.platformVideoId
    ),
    index('idx_social_videos_account_id').on(table.socialAccountId),
    index('idx_social_videos_visible_pub').on(table.isVisible, table.publishedAt),
    index('idx_social_videos_featured_order').on(table.isFeatured, table.displayOrder),
  ]
);

export const socialSyncLogs = sqliteTable(
  'social_sync_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    socialAccountId: integer('social_account_id')
      .notNull()
      .references(() => socialAccounts.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(), // 'facebook' | 'tiktok'
    syncType: text('sync_type').notNull().default('manual'), // 'manual' | 'scheduled' | 'webhook' | 'oauth'
    status: text('status').notNull(), // 'success' | 'error' | 'partial'
    videosSynced: integer('videos_synced').notNull().default(0),
    errorMessage: text('error_message').notNull().default(''),
    startedAt: text('started_at').notNull(),
    finishedAt: text('finished_at').notNull(),
  },
  (table) => [
    index('idx_social_sync_logs_account_time').on(table.socialAccountId, table.finishedAt),
    index('idx_social_sync_logs_finished_at').on(table.finishedAt),
  ]
);

export const socialWebhookEvents = sqliteTable(
  'social_webhook_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    platform: text('platform').notNull(),
    eventKey: text('event_key').notNull().unique(),
    videoId: text('video_id').notNull().default(''),
    status: text('status').notNull().default('processed'),
    receivedAt: text('received_at').notNull(),
  },
  (table) => [index('idx_social_webhook_received').on(table.receivedAt)]
);
