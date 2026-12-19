import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type Request } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { and, asc, count, desc, eq, gte, like, lte, or } from 'drizzle-orm';
import {
  BACKUP_DIR,
  CV_UPLOAD_DIR,
  PRODUCT_UPLOAD_DIR,
  db,
  sqlite,
} from '../db/index.ts';
import {
  admins,
  applications,
  categories,
  companySettings,
  orderEvents,
  orderItems,
  orders,
  products,
  socialAccounts,
  socialSyncLogs,
  socialVideos,
} from '../db/schema.ts';
import { createDatabaseBackup, listDatabaseBackups } from '../db/backup.ts';
import {
  authenticateAdminCredentials,
  getAuthStatus,
  getEnvPasscode,
  hasAnyAdminAccount,
  hashPassword,
  requireAdmin,
  signAdminToken,
  type AuthenticatedRequest,
} from './auth.ts';
import { buildWhatsAppClickToChatUrl } from './whatsapp.ts';
import { verifyMetaHubSignature } from './crypto.ts';
import {
  OAUTH_STATE_COOKIE_NAME,
  createSocialOAuthState,
  getAppBaseUrl,
  getMetaRedirectUri,
  getMetaWebhookCallbackUrl,
  getStateCookieOptions,
  getTikTokRedirectUri,
  validateRedirectUriConfig,
} from './oauthHelpers.ts';
import {
  disconnectSocialAccount,
  getMetaAppConfig,
  processFacebookWebhookPayload,
  syncAllSocialAccounts,
  syncSingleAccount,
} from './socialSync.ts';

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function escapeLikePattern(input: string): string {
  return input.replace(/[%_\\]/g, '');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return phone.replace(/[^\d+]/g, '').length >= 7;
}

function sanitizeSafeUrl(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function readHeaderBytes(filePath: string, length = 12): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function verifyImageMagicBytes(filePath: string, ext: string): boolean {
  const header = readHeaderBytes(filePath, 12);
  if (ext === '.jpg' || ext === '.jpeg') {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    );
  }
  if (ext === '.webp') {
    return (
      header.length >= 12 &&
      header.subarray(0, 4).toString('ascii') === 'RIFF' &&
      header.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function verifyCvMagicBytes(filePath: string, ext: string): boolean {
  const header = readHeaderBytes(filePath, 8);
  if (ext === '.pdf') {
    return header.length >= 5 && header.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    return header.length >= 4 && header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
  }
  if (ext === '.doc') {
    return (
      header.length >= 4 &&
      header[0] === 0xd0 &&
      header[1] === 0xcf &&
      header[2] === 0x11 &&
      header[3] === 0xe0
    );
  }
  return false;
}

function makeSlug(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString('hex');
  return base ? `${base}-${suffix}` : `item-${suffix}`;
}

function getSettingValue(key: string): string {
  const row = db
    .select({ settingValue: companySettings.settingValue })
    .from(companySettings)
    .where(eq(companySettings.settingKey, key))
    .get();
  return row?.settingValue ?? '';
}

function getAllSettingsMap(): Record<string, string> {
  const rows = db.select().from(companySettings).all();
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.settingKey] = r.settingValue;
  }
  return map;
}

function generateOrderNumber(businessType: 'grocery' | 'wholesale'): string {
  const prefix = businessType === 'grocery' ? 'GR' : 'WH';
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

function generateApplicationNumber(type: 'career' | 'investor' | 'wholesale_partner'): string {
  const prefix = type === 'career' ? 'JOB' : type === 'investor' ? 'INV' : 'PRT';
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRODUCT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = ['.jpg', '.jpeg', '.png', '.webp'];
    const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExt.includes(ext) && allowedMime.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('শুধুমাত্র JPG, PNG বা WebP ছবি আপলোড করা যাবে।'));
    }
  },
});

const cvUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, CV_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = ['.pdf', '.doc', '.docx'];
    const allowedMime = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExt.includes(ext) && allowedMime.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('শুধুমাত্র PDF, DOC বা DOCX ফাইল আপলোড করা যাবে।'));
    }
  },
});

export function createApiRouter() {
  const router = express.Router();

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const submitLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'লগইন চেষ্টার সীমা অতিক্রম করেছে। ১৫ মিনিট পর আবার চেষ্টা করুন।' },
  });

  // =========================================================
  // FACEBOOK PAGE WEBHOOKS (Signature-verified, outside user submit limiter)
  // =========================================================
  router.get('/webhooks/facebook', (req, res) => {
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const token = typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';

    const { verifyToken } = getMetaAppConfig();
    if (!verifyToken) {
      res.status(503).send('META_WEBHOOK_VERIFY_TOKEN not configured');
      return;
    }

    const expectedBuf = Buffer.from(verifyToken, 'utf8');
    const receivedBuf = Buffer.from(token, 'utf8');
    const tokenValid =
      expectedBuf.length === receivedBuf.length && crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (mode === 'subscribe' && tokenValid) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    res.sendStatus(403);
  });

  router.post('/webhooks/facebook', async (req, res) => {
    const { appSecret } = getMetaAppConfig();
    const signature = req.header('X-Hub-Signature-256');
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (!appSecret || !verifyMetaHubSignature(rawBody, signature, appSecret)) {
      res.status(403).json({ error: 'Invalid webhook signature' });
      return;
    }

    try {
      await processFacebookWebhookPayload(req.body);
      res.status(200).send('EVENT_RECEIVED');
    } catch (err) {
      console.error('Facebook webhook processing error:', err);
      res.status(200).send('EVENT_RECEIVED');
    }
  });

  router.use(generalLimiter);

  // Healthcheck for Coolify / Docker
  router.get('/health', (_req, res) => {
    try {
      sqlite.prepare('SELECT 1').get();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(500).json({ status: 'error' });
    }
  });

  // =========================================================
  // PUBLIC API (Strictly non-sensitive public data, zero prices)
  // =========================================================
  router.get('/public/site-info', (_req, res) => {
    const s = getAllSettingsMap();
    res.json({
      companyName: s.company_name || 'সুন্দরবন গ্রোসারি ও পাইকারি বাজার',
      logoUrl: s.logo_url || '',
      address: s.address || '',
      phone: s.phone || '',
      email: s.email || '',
      jobContact: s.job_contact || '',
      investmentContact: s.investment_contact || '',
      partnershipContact: s.partnership_contact || '',
      socialLinks: {
        facebook: s.facebook_url || '',
        instagram: s.instagram_url || '',
        linkedin: s.linkedin_url || '',
        tiktok: s.tiktok_url || '',
      },
      about: {
        intro: s.about_intro || '',
        history: s.about_history || '',
        mission: s.about_mission || '',
        vision: s.about_vision || '',
        grocery: s.about_grocery || '',
        wholesale: s.about_wholesale || '',
        whyUs: s.about_why_us || '',
      },
      groceryWhatsappConfigured: (s.grocery_whatsapp || '').replace(/[^\d]/g, '').length >= 8,
      wholesaleWhatsappConfigured: (s.wholesale_whatsapp || '').replace(/[^\d]/g, '').length >= 8,
    });
  });

  router.get('/public/home-highlights', (_req, res) => {
    const groceryCats = db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        businessType: categories.businessType,
        description: categories.description,
        sortOrder: categories.sortOrder,
      })
      .from(categories)
      .where(eq(categories.businessType, 'grocery'))
      .orderBy(categories.sortOrder, categories.name)
      .limit(4)
      .all();

    const wholesaleCats = db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        businessType: categories.businessType,
        description: categories.description,
        sortOrder: categories.sortOrder,
      })
      .from(categories)
      .where(eq(categories.businessType, 'wholesale'))
      .orderBy(categories.sortOrder, categories.name)
      .limit(4)
      .all();

    const groceryFeatured = db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        description: products.description,
        image: products.image,
        categoryId: products.categoryId,
        businessType: products.businessType,
        brand: products.brand,
        unit: products.unit,
        availability: products.availability,
        isFeatured: products.isFeatured,
      })
      .from(products)
      .where(eq(products.businessType, 'grocery'))
      .orderBy(desc(products.isFeatured), desc(products.id))
      .limit(4)
      .all();

    const wholesaleFeatured = db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        description: products.description,
        image: products.image,
        categoryId: products.categoryId,
        businessType: products.businessType,
        brand: products.brand,
        unit: products.unit,
        availability: products.availability,
        isFeatured: products.isFeatured,
      })
      .from(products)
      .where(eq(products.businessType, 'wholesale'))
      .orderBy(desc(products.isFeatured), desc(products.id))
      .limit(4)
      .all();

    const videos = db
      .select({
        id: socialVideos.id,
        socialAccountId: socialVideos.socialAccountId,
        platform: socialVideos.platform,
        platformVideoId: socialVideos.platformVideoId,
        accountName: socialAccounts.accountName,
        accountHandle: socialAccounts.accountHandle,
        title: socialVideos.title,
        description: socialVideos.description,
        embedUrl: socialVideos.embedUrl,
        permalinkUrl: socialVideos.permalinkUrl,
        thumbnailUrl: socialVideos.thumbnailUrl,
        publishedAt: socialVideos.publishedAt,
        fetchedAt: socialVideos.fetchedAt,
        isVisible: socialVideos.isVisible,
        isFeatured: socialVideos.isFeatured,
        displayOrder: socialVideos.displayOrder,
      })
      .from(socialVideos)
      .innerJoin(socialAccounts, eq(socialVideos.socialAccountId, socialAccounts.id))
      .where(eq(socialVideos.isVisible, 1))
      .orderBy(desc(socialVideos.isFeatured), asc(socialVideos.displayOrder), desc(socialVideos.publishedAt))
      .limit(12)
      .all();

    res.json({
      popularCategories: {
        grocery: groceryCats,
        wholesale: wholesaleCats,
      },
      featuredProducts: {
        grocery: groceryFeatured,
        wholesale: wholesaleFeatured,
      },
      socialVideos: videos,
    });
  });

  router.get('/public/social-videos', (req, res) => {
    const platform = req.query.platform;
    const conditions = [eq(socialVideos.isVisible, 1)];
    if (platform === 'facebook' || platform === 'tiktok') {
      conditions.push(eq(socialVideos.platform, platform));
    }

    const videos = db
      .select({
        id: socialVideos.id,
        socialAccountId: socialVideos.socialAccountId,
        platform: socialVideos.platform,
        platformVideoId: socialVideos.platformVideoId,
        accountName: socialAccounts.accountName,
        accountHandle: socialAccounts.accountHandle,
        title: socialVideos.title,
        description: socialVideos.description,
        embedUrl: socialVideos.embedUrl,
        permalinkUrl: socialVideos.permalinkUrl,
        thumbnailUrl: socialVideos.thumbnailUrl,
        publishedAt: socialVideos.publishedAt,
        fetchedAt: socialVideos.fetchedAt,
        isVisible: socialVideos.isVisible,
        isFeatured: socialVideos.isFeatured,
        displayOrder: socialVideos.displayOrder,
      })
      .from(socialVideos)
      .innerJoin(socialAccounts, eq(socialVideos.socialAccountId, socialAccounts.id))
      .where(and(...conditions))
      .orderBy(desc(socialVideos.isFeatured), asc(socialVideos.displayOrder), desc(socialVideos.publishedAt))
      .limit(24)
      .all();

    res.json({ videos });
  });

  router.get('/public/catalog', (req, res) => {
    const businessType = req.query.businessType === 'wholesale' ? 'wholesale' : req.query.businessType === 'grocery' ? 'grocery' : null;
    if (!businessType) {
      res.status(400).json({ error: 'সঠিক ব্যবসার ধরন (grocery বা wholesale) উল্লেখ করুন।' });
      return;
    }

    const categoryIdParam = req.query.categoryId ? Number(req.query.categoryId) : null;
    const search = sanitizeText(req.query.search, 100);

    const catRows = db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        businessType: categories.businessType,
        description: categories.description,
        sortOrder: categories.sortOrder,
      })
      .from(categories)
      .where(eq(categories.businessType, businessType))
      .orderBy(categories.sortOrder, categories.name)
      .all();

    const conditions = [eq(products.businessType, businessType)];
    if (categoryIdParam && Number.isInteger(categoryIdParam)) {
      conditions.push(eq(products.categoryId, categoryIdParam));
    }
    const safeSearch = escapeLikePattern(search);
    if (safeSearch) {
      const pattern = `%${safeSearch}%`;
      conditions.push(
        or(
          like(products.name, pattern),
          like(products.brand, pattern),
          like(products.description, pattern)
        )!
      );
    }

    const prodRows = db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        description: products.description,
        image: products.image,
        categoryId: products.categoryId,
        businessType: products.businessType,
        brand: products.brand,
        unit: products.unit,
        availability: products.availability,
      })
      .from(products)
      .where(and(...conditions))
      .orderBy(desc(products.id))
      .all();

    res.json({
      businessType,
      categories: catRows,
      products: prodRows,
    });
  });

  // =========================================================
  // ORDER SUBMISSION (Atomic SQLite Transaction -> WhatsApp)
  // =========================================================
  router.post('/orders', submitLimiter, (req, res) => {
    const businessType = req.body?.businessType;
    if (businessType !== 'grocery' && businessType !== 'wholesale') {
      res.status(400).json({ error: 'সঠিক অর্ডার বিভাগ নির্বাচন করুন।' });
      return;
    }

    const customerName = sanitizeText(req.body?.customerName, 120);
    const customerPhone = sanitizeText(req.body?.customerPhone, 30);
    const customerAddress = sanitizeText(req.body?.customerAddress, 400);
    const notes = sanitizeText(req.body?.notes, 500);
    const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 80) || null;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'সম্পূর্ণ নাম প্রদান করুন।' });
      return;
    }
    if (!customerPhone || customerPhone.replace(/[^\d+]/g, '').length < 7) {
      res.status(400).json({ error: 'সঠিক মোবাইল নম্বর প্রদান করুন।' });
      return;
    }
    if (!customerAddress || customerAddress.length < 5) {
      res.status(400).json({ error: 'বিস্তারিত ঠিকানা প্রদান করুন।' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 100) {
      res.status(400).json({ error: 'অর্ডার করার জন্য কমপক্ষে একটি পণ্য নির্বাচন করুন।' });
      return;
    }

    // Deduplicate and validate shape of requested items
    const itemQtyMap = new Map<number, number>();
    for (const entry of rawItems) {
      const productId = Number(entry?.productId);
      const quantity = Number(entry?.quantity);
      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'অবৈধ পণ্যের তথ্য পাওয়া গেছে।' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
        res.status(400).json({ error: 'পণ্যের পরিমাণ ১ থেকে ১০,০০০ এর মধ্যে হতে হবে।' });
        return;
      }
      itemQtyMap.set(productId, (itemQtyMap.get(productId) || 0) + quantity);
    }

    try {
      const result = sqlite.transaction(() => {
        // Prevent duplicate order submission on repeated button clicks
        if (idempotencyKey) {
          const existing = db
            .select()
            .from(orders)
            .where(eq(orders.idempotencyKey, idempotencyKey))
            .get();
          if (existing) {
            const existingItems = db
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, existing.id))
              .all();
            const managerKey = existing.businessType === 'grocery' ? 'grocery_whatsapp' : 'wholesale_whatsapp';
            const rawManagerPhone = getSettingValue(managerKey);
            const wa = buildWhatsAppClickToChatUrl(rawManagerPhone, {
              orderNumber: existing.orderNumber,
              businessType: existing.businessType as 'grocery' | 'wholesale',
              customerName: existing.customerName,
              customerPhone: existing.customerPhone,
              customerAddress: existing.customerAddress,
              notes: existing.notes,
              createdAt: existing.createdAt,
              items: existingItems.map((it) => ({
                productName: it.productNameSnapshot,
                unit: it.unitSnapshot,
                quantity: it.quantity,
              })),
            });
            return {
              orderNumber: existing.orderNumber,
              businessType: existing.businessType,
              createdAt: existing.createdAt,
              whatsappUrl: wa.whatsappUrl,
              destinationConfigured: wa.destinationConfigured,
              items: existingItems.map((it) => ({
                productName: it.productNameSnapshot,
                unit: it.unitSnapshot,
                quantity: it.quantity,
              })),
            };
          }
        }

        // Independently validate each product ID & businessType in SQLite
        const verifiedItems: Array<{
          productId: number;
          productName: string;
          unit: string;
          quantity: number;
        }> = [];

        for (const [productId, quantity] of itemQtyMap.entries()) {
          const prod = db
            .select()
            .from(products)
            .where(eq(products.id, productId))
            .get();

          if (!prod) {
            throw new Error(`PRODUCT_NOT_FOUND:${productId}`);
          }
          if (prod.businessType !== businessType) {
            throw new Error(`BUSINESS_MISMATCH:${prod.name}`);
          }
          if (prod.availability === 'out_of_stock') {
            throw new Error(`OUT_OF_STOCK:${prod.name}`);
          }

          verifiedItems.push({
            productId: prod.id,
            productName: prod.name,
            unit: prod.unit,
            quantity,
          });
        }

        const nowIso = new Date().toISOString();
        const formattedDate = new Date().toLocaleString('en-GB', {
          timeZone: 'Asia/Dhaka',
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });

        let orderNumber = generateOrderNumber(businessType);
        while (db.select({ id: orders.id }).from(orders).where(eq(orders.orderNumber, orderNumber)).get()) {
          orderNumber = generateOrderNumber(businessType);
        }

        // Mandatory independent WhatsApp routing by business_type
        const managerSettingKey = businessType === 'grocery' ? 'grocery_whatsapp' : 'wholesale_whatsapp';
        const managerWhatsapp = getSettingValue(managerSettingKey);
        const { whatsappUrl, destinationConfigured } = buildWhatsAppClickToChatUrl(managerWhatsapp, {
          orderNumber,
          businessType,
          customerName,
          customerPhone,
          customerAddress,
          notes,
          createdAt: formattedDate,
          items: verifiedItems.map((it) => ({
            productName: it.productName,
            unit: it.unit,
            quantity: it.quantity,
          })),
        });

        const insertedOrder = db
          .insert(orders)
          .values({
            orderNumber,
            idempotencyKey,
            businessType,
            customerName,
            customerPhone,
            customerAddress,
            notes,
            orderStatus: 'new',
            whatsappUrl,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .returning({ id: orders.id })
          .get();

        for (const item of verifiedItems) {
          db.insert(orderItems)
            .values({
              orderId: insertedOrder.id,
              productId: item.productId,
              productNameSnapshot: item.productName,
              unitSnapshot: item.unit,
              quantity: item.quantity,
            })
            .run();
        }

        db.insert(orderEvents)
          .values({
            orderId: insertedOrder.id,
            eventType: 'order_created',
            actor: 'customer',
            note: `Order saved in SQLite and WhatsApp link generated for ${businessType} division.`,
            createdAt: nowIso,
          })
          .run();

        return {
          orderNumber,
          businessType,
          createdAt: nowIso,
          whatsappUrl,
          destinationConfigured,
          items: verifiedItems.map((it) => ({
            productName: it.productName,
            unit: it.unit,
            quantity: it.quantity,
          })),
        };
      })();

      res.status(201).json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('PRODUCT_NOT_FOUND:')) {
        res.status(400).json({ error: 'আপনার কার্টের একটি পণ্য বর্তমানে ডাটাবেসে পাওয়া যায়নি। অনুগ্রহ করে কার্ট রিফ্রেশ করুন।' });
        return;
      }
      if (msg.startsWith('BUSINESS_MISMATCH:')) {
        res.status(400).json({ error: 'গ্রোসারি এবং হোলসেল পণ্য একসাথে অর্ডার করা যাবে না।' });
        return;
      }
      if (msg.startsWith('OUT_OF_STOCK:')) {
        const pname = msg.split(':')[1] || '';
        res.status(400).json({ error: `"${pname}" বর্তমানে স্টকে নেই। অনুগ্রহ করে কার্ট থেকে সরান।` });
        return;
      }
      console.error('Order transaction error:', err);
      res.status(500).json({ error: 'অর্ডার সংরক্ষণ করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    }
  });

  // =========================================================
  // WORK WITH US APPLICATIONS (SQLite persisted)
  // =========================================================
  router.post('/applications/career', submitLimiter, (req, res, next) => {
    cvUpload.single('cv')(req, res, (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'সিভি আপলোডে সমস্যা হয়েছে।' });
        return;
      }
      next();
    });
  }, (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 30);
    const address = sanitizeText(req.body?.address, 300);
    const email = sanitizeText(req.body?.email, 120);
    const position = sanitizeText(req.body?.position, 120);
    const education = sanitizeText(req.body?.education, 200);
    const experience = sanitizeText(req.body?.experience, 500);
    const message = sanitizeText(req.body?.message, 1000);

    if (!fullName || !isValidPhone(phone) || !address || !isValidEmail(email) || !position) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(400).json({ error: 'সকল আবশ্যকীয় তথ্য (নাম, সঠিক ফোন, ঠিকানা, সঠিক ইমেইল, পদবি) পূরণ করুন।' });
      return;
    }

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      if (!verifyCvMagicBytes(req.file.path, ext)) {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        res.status(400).json({ error: 'সিভি ফাইলের ফরম্যাট অবৈধ বা ক্ষতিগ্রস্ত। শুধুমাত্র প্রকৃত PDF, DOC বা DOCX আপলোড করুন।' });
        return;
      }
    }

    const now = new Date().toISOString();
    const applicationNumber = generateApplicationNumber('career');
    const cvFilename = req.file ? path.basename(req.file.path) : '';

    db.insert(applications)
      .values({
        applicationNumber,
        applicationType: 'career',
        applicantName: fullName,
        phone,
        email,
        address,
        formData: JSON.stringify({
          position,
          education,
          experience,
          message,
          originalCvName: req.file?.originalname || '',
        }),
        cvFilePath: cvFilename,
        applicationStatus: 'new',
        internalNotes: '',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    res.status(201).json({
      applicationNumber,
      applicationType: 'career',
      createdAt: now,
    });
  });

  router.post('/applications/investor', submitLimiter, (req, res) => {
    const name = sanitizeText(req.body?.name, 120);
    const phone = sanitizeText(req.body?.phone, 30);
    const address = sanitizeText(req.body?.address, 300);
    const email = sanitizeText(req.body?.email, 120);
    const investmentInterest = sanitizeText(req.body?.investmentInterest, 200);
    const proposedAmount = sanitizeText(req.body?.proposedAmount, 120);
    const businessExperience = sanitizeText(req.body?.businessExperience, 800);
    const investmentProposal = sanitizeText(req.body?.investmentProposal, 1500);
    const message = sanitizeText(req.body?.message, 1000);

    if (!name || !isValidPhone(phone) || !address || !isValidEmail(email) || !investmentInterest || !proposedAmount || !investmentProposal) {
      res.status(400).json({ error: 'সকল আবশ্যকীয় বিনিয়োগ তথ্য (সঠিক ফোন ও ইমেইলসহ) পূরণ করুন।' });
      return;
    }

    const now = new Date().toISOString();
    const applicationNumber = generateApplicationNumber('investor');

    db.insert(applications)
      .values({
        applicationNumber,
        applicationType: 'investor',
        applicantName: name,
        phone,
        email,
        address,
        formData: JSON.stringify({
          investmentInterest,
          proposedAmount,
          businessExperience,
          investmentProposal,
          message,
        }),
        cvFilePath: '',
        applicationStatus: 'new',
        internalNotes: '',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    res.status(201).json({
      applicationNumber,
      applicationType: 'investor',
      createdAt: now,
    });
  });

  router.post('/applications/wholesale-partner', submitLimiter, (req, res) => {
    const businessName = sanitizeText(req.body?.businessName, 160);
    const ownerName = sanitizeText(req.body?.ownerName, 120);
    const phone = sanitizeText(req.body?.phone, 30);
    const whatsappNumber = sanitizeText(req.body?.whatsappNumber, 30);
    const address = sanitizeText(req.body?.address, 300);
    const businessType = sanitizeText(req.body?.businessType, 120);
    const currentActivities = sanitizeText(req.body?.currentActivities, 800);
    const partnershipInterest = sanitizeText(req.body?.partnershipInterest, 800);
    const message = sanitizeText(req.body?.message, 1000);

    if (!businessName || !ownerName || !isValidPhone(phone) || !isValidPhone(whatsappNumber) || !address || !businessType) {
      res.status(400).json({ error: 'সকল আবশ্যকীয় ব্যবসায়িক তথ্য (সঠিক ফোন ও হোয়াটসঅ্যাপ নম্বরসহ) পূরণ করুন।' });
      return;
    }

    const now = new Date().toISOString();
    const applicationNumber = generateApplicationNumber('wholesale_partner');

    db.insert(applications)
      .values({
        applicationNumber,
        applicationType: 'wholesale_partner',
        applicantName: `${ownerName} (${businessName})`,
        phone,
        email: '',
        address,
        formData: JSON.stringify({
          businessName,
          ownerName,
          whatsappNumber,
          businessType,
          currentActivities,
          partnershipInterest,
          message,
        }),
        cvFilePath: '',
        applicationStatus: 'new',
        internalNotes: '',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    res.status(201).json({
      applicationNumber,
      applicationType: 'wholesale_partner',
      createdAt: now,
    });
  });

  // =========================================================
  // ADMIN AUTHENTICATION
  // =========================================================
  router.get('/admin/auth/status', (req, res) => {
    res.json(getAuthStatus(req));
  });

  router.post('/admin/auth/setup', authLimiter, (req, res) => {
    if (getEnvPasscode().length > 0 || hasAnyAdminAccount()) {
      res.status(403).json({ error: 'অ্যাডমিন অ্যাকাউন্ট ইতিমধ্যে সেটআপ করা হয়েছে।' });
      return;
    }

    const username = sanitizeText(req.body?.username, 60).toLowerCase() || 'admin';
    const email = sanitizeText(req.body?.email, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (password.length < 8) {
      res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।' });
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    const created = sqlite.transaction(() => {
      if (hasAnyAdminAccount()) {
        return null;
      }
      return db
        .insert(admins)
        .values({
          username,
          email,
          passwordHash,
          role: 'admin',
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: admins.id, username: admins.username, role: admins.role })
        .get();
    })();

    if (!created) {
      res.status(403).json({ error: 'অ্যাডমিন অ্যাকাউন্ট ইতিমধ্যে সেটআপ করা হয়েছে।' });
      return;
    }

    const token = signAdminToken({
      sub: String(created.id),
      username: created.username,
      role: created.role,
    });

    res.status(201).json({ token, username: created.username });
  });

  router.post('/admin/auth/login', authLimiter, (req, res) => {
    const username = sanitizeText(req.body?.username, 60) || 'admin';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const payload = authenticateAdminCredentials(username, password);
    if (!payload) {
      res.status(401).json({ error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' });
      return;
    }

    const token = signAdminToken({
      sub: payload.sub,
      username: payload.username,
      role: payload.role,
    });

    res.json({ token, username: payload.username });
  });

  // =========================================================
  // PROTECTED ADMIN ROUTES
  // =========================================================
  router.use('/admin', requireAdmin);

  router.get('/admin/dashboard', (_req, res) => {
    const [{ value: groceryProducts }] = db
      .select({ value: count() })
      .from(products)
      .where(eq(products.businessType, 'grocery'))
      .all();

    const [{ value: wholesaleProducts }] = db
      .select({ value: count() })
      .from(products)
      .where(eq(products.businessType, 'wholesale'))
      .all();

    const [{ value: newGroceryOrders }] = db
      .select({ value: count() })
      .from(orders)
      .where(and(eq(orders.businessType, 'grocery'), eq(orders.orderStatus, 'new')))
      .all();

    const [{ value: newWholesaleOrders }] = db
      .select({ value: count() })
      .from(orders)
      .where(and(eq(orders.businessType, 'wholesale'), eq(orders.orderStatus, 'new')))
      .all();

    const [{ value: jobApplications }] = db
      .select({ value: count() })
      .from(applications)
      .where(eq(applications.applicationType, 'career'))
      .all();

    const [{ value: investorApplications }] = db
      .select({ value: count() })
      .from(applications)
      .where(eq(applications.applicationType, 'investor'))
      .all();

    const [{ value: partnerApplications }] = db
      .select({ value: count() })
      .from(applications)
      .where(eq(applications.applicationType, 'wholesale_partner'))
      .all();

    res.json({
      stats: {
        groceryProducts,
        wholesaleProducts,
        newGroceryOrders,
        newWholesaleOrders,
        jobApplications,
        investorApplications,
        partnerApplications,
      },
      backups: listDatabaseBackups().slice(0, 5),
    });
  });

  // Categories CRUD
  router.get('/admin/categories', (_req, res) => {
    const rows = db.select().from(categories).orderBy(categories.businessType, categories.sortOrder, categories.name).all();
    res.json({ categories: rows });
  });

  router.post('/admin/categories', (req, res) => {
    const name = sanitizeText(req.body?.name, 100);
    const businessType = req.body?.businessType;
    const description = sanitizeText(req.body?.description, 300);
    const sortOrder = Number.isInteger(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : 0;

    if (!name || (businessType !== 'grocery' && businessType !== 'wholesale')) {
      res.status(400).json({ error: 'ক্যাটাগরির নাম ও ব্যবসার ধরন আবশ্যক।' });
      return;
    }

    const now = new Date().toISOString();
    const created = db
      .insert(categories)
      .values({
        name,
        slug: makeSlug(name),
        businessType,
        description,
        sortOrder,
        createdAt: now,
      })
      .returning()
      .get();

    res.status(201).json({ category: created });
  });

  router.put('/admin/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const name = sanitizeText(req.body?.name, 100);
    const description = sanitizeText(req.body?.description, 300);
    const sortOrder = Number.isInteger(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : 0;

    if (!Number.isInteger(id) || !name) {
      res.status(400).json({ error: 'সঠিক ক্যাটাগরি তথ্য প্রদান করুন।' });
      return;
    }

    const updated = db
      .update(categories)
      .set({ name, description, sortOrder })
      .where(eq(categories.id, id))
      .returning()
      .get();

    if (!updated) {
      res.status(404).json({ error: 'ক্যাটাগরি পাওয়া যায়নি।' });
      return;
    }
    res.json({ category: updated });
  });

  router.delete('/admin/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ আইডি।' });
      return;
    }

    const [{ value: linkedProducts }] = db
      .select({ value: count() })
      .from(products)
      .where(eq(products.categoryId, id))
      .all();

    if (linkedProducts > 0) {
      res.status(409).json({ error: 'এই ক্যাটাগরিতে পণ্য যুক্ত আছে। আগে পণ্যগুলো অন্য ক্যাটাগরিতে সরান বা মুছুন।' });
      return;
    }

    db.delete(categories).where(eq(categories.id, id)).run();
    res.json({ deleted: true });
  });

  // Product Image Upload
  router.post('/admin/upload-image', (req, res, next) => {
    imageUpload.single('image')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'ছবি আপলোড করা যায়নি।' });
        return;
      }
      next();
    });
  }, (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'কোনো ছবি নির্বাচন করা হয়নি।' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!verifyImageMagicBytes(req.file.path, ext)) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(400).json({ error: 'অবৈধ ছবি ফাইল। শুধুমাত্র প্রকৃত JPG, PNG বা WebP আপলোড করা যাবে।' });
      return;
    }
    const filename = path.basename(req.file.path);
    res.status(201).json({ imageUrl: `/uploads/products/${filename}` });
  });

  // Products CRUD
  router.get('/admin/products', (req, res) => {
    const biz = req.query.businessType;
    const rows =
      biz === 'grocery' || biz === 'wholesale'
        ? db.select().from(products).where(eq(products.businessType, biz)).orderBy(desc(products.id)).all()
        : db.select().from(products).orderBy(desc(products.id)).all();
    res.json({ products: rows });
  });

  router.post('/admin/products', (req, res) => {
    const name = sanitizeText(req.body?.name, 160);
    const description = sanitizeText(req.body?.description, 1000);
    const image = sanitizeText(req.body?.image, 300);
    const categoryId = Number(req.body?.categoryId);
    const businessType = req.body?.businessType;
    const brand = sanitizeText(req.body?.brand, 100);
    const unit = sanitizeText(req.body?.unit, 80);
    const availability = req.body?.availability;
    const isFeatured = req.body?.isFeatured ? 1 : 0;

    if (!name || !unit || !Number.isInteger(categoryId) || (businessType !== 'grocery' && businessType !== 'wholesale')) {
      res.status(400).json({ error: 'পণ্যের নাম, একক, ক্যাটাগরি এবং ব্যবসার ধরন আবশ্যক।' });
      return;
    }

    const validAvailability =
      availability === 'limited' || availability === 'out_of_stock' ? availability : 'in_stock';

    const cat = db.select().from(categories).where(eq(categories.id, categoryId)).get();
    if (!cat || cat.businessType !== businessType) {
      res.status(400).json({ error: 'নির্বাচিত ক্যাটাগরিটি এই ব্যবসার ধরনের সাথে সামঞ্জস্যপূর্ণ নয়।' });
      return;
    }

    const now = new Date().toISOString();
    const created = db
      .insert(products)
      .values({
        name,
        slug: makeSlug(name),
        description,
        image,
        categoryId,
        businessType,
        brand,
        unit,
        availability: validAvailability,
        isFeatured,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    res.status(201).json({ product: created });
  });

  router.put('/admin/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ পণ্যের আইডি।' });
      return;
    }

    const name = sanitizeText(req.body?.name, 160);
    const description = sanitizeText(req.body?.description, 1000);
    const image = sanitizeText(req.body?.image, 300);
    const categoryId = Number(req.body?.categoryId);
    const businessType = req.body?.businessType;
    const brand = sanitizeText(req.body?.brand, 100);
    const unit = sanitizeText(req.body?.unit, 80);
    const availability = req.body?.availability;
    const isFeatured = req.body?.isFeatured ? 1 : 0;

    if (!name || !unit || !Number.isInteger(categoryId) || (businessType !== 'grocery' && businessType !== 'wholesale')) {
      res.status(400).json({ error: 'পণ্যের সকল আবশ্যকীয় তথ্য প্রদান করুন।' });
      return;
    }

    const validAvailability =
      availability === 'limited' || availability === 'out_of_stock' ? availability : 'in_stock';

    const cat = db.select().from(categories).where(eq(categories.id, categoryId)).get();
    if (!cat || cat.businessType !== businessType) {
      res.status(400).json({ error: 'নির্বাচিত ক্যাটাগরিটি এই ব্যবসার ধরনের সাথে সামঞ্জস্যপূর্ণ নয়।' });
      return;
    }

    const now = new Date().toISOString();
    const updated = db
      .update(products)
      .set({
        name,
        description,
        image,
        categoryId,
        businessType,
        brand,
        unit,
        availability: validAvailability,
        isFeatured,
        updatedAt: now,
      })
      .where(eq(products.id, id))
      .returning()
      .get();

    if (!updated) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি।' });
      return;
    }

    res.json({ product: updated });
  });

  router.delete('/admin/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ আইডি।' });
      return;
    }
    db.delete(products).where(eq(products.id, id)).run();
    res.json({ deleted: true });
  });

  // Orders Management
  router.get('/admin/orders', (req, res) => {
    const businessType = req.query.businessType;
    const status = sanitizeText(req.query.status, 30);
    const search = sanitizeText(req.query.search, 100);
    const dateFrom = sanitizeText(req.query.dateFrom, 30);
    const dateTo = sanitizeText(req.query.dateTo, 30);

    const conditions = [];
    if (businessType === 'grocery' || businessType === 'wholesale') {
      conditions.push(eq(orders.businessType, businessType));
    }
    if (status && status !== 'all') {
      conditions.push(eq(orders.orderStatus, status));
    }
    const safeOrderSearch = escapeLikePattern(search);
    if (safeOrderSearch) {
      const pattern = `%${safeOrderSearch}%`;
      conditions.push(
        or(
          like(orders.orderNumber, pattern),
          like(orders.customerName, pattern),
          like(orders.customerPhone, pattern)
        )!
      );
    }
    if (dateFrom) {
      conditions.push(gte(orders.createdAt, `${dateFrom}T00:00:00.000Z`));
    }
    if (dateTo) {
      conditions.push(lte(orders.createdAt, `${dateTo}T23:59:59.999Z`));
    }

    const orderRows =
      conditions.length > 0
        ? db.select().from(orders).where(and(...conditions)).orderBy(desc(orders.id)).all()
        : db.select().from(orders).orderBy(desc(orders.id)).all();

    const itemsByOrder = new Map<number, typeof orderItems.$inferSelect[]>();
    for (const o of orderRows) {
      const items = db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).all();
      itemsByOrder.set(o.id, items);
    }

    res.json({
      orders: orderRows.map((o) => ({
        ...o,
        items: itemsByOrder.get(o.id) || [],
      })),
    });
  });

  router.get('/admin/orders/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ অর্ডার আইডি।' });
      return;
    }
    const order = db.select().from(orders).where(eq(orders.id, id)).get();
    if (!order) {
      res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি।' });
      return;
    }
    const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
    const events = db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(desc(orderEvents.id)).all();
    res.json({ order: { ...order, items, events } });
  });

  router.patch('/admin/orders/:id', (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const orderStatus = sanitizeText(req.body?.orderStatus, 30);
    const note = sanitizeText(req.body?.note, 300);
    const allowed = ['new', 'contacted', 'confirmed', 'completed', 'cancelled'];

    if (!Number.isInteger(id) || !allowed.includes(orderStatus)) {
      res.status(400).json({ error: 'সঠিক অর্ডার স্ট্যাটাস নির্বাচন করুন।' });
      return;
    }

    const now = new Date().toISOString();
    const updated = sqlite.transaction(() => {
      const row = db
        .update(orders)
        .set({ orderStatus, updatedAt: now })
        .where(eq(orders.id, id))
        .returning()
        .get();
      if (!row) return null;

      db.insert(orderEvents)
        .values({
          orderId: id,
          eventType: 'status_changed',
          actor: req.admin?.username || 'admin',
          note: note || `Status changed to ${orderStatus}`,
          createdAt: now,
        })
        .run();

      return row;
    })();

    if (!updated) {
      res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি।' });
      return;
    }
    res.json({ order: updated });
  });

  // Applications Management
  router.get('/admin/applications', (req, res) => {
    const type = sanitizeText(req.query.type, 30);
    const status = sanitizeText(req.query.status, 30);
    const conditions = [];

    if (type === 'career' || type === 'investor' || type === 'wholesale_partner') {
      conditions.push(eq(applications.applicationType, type));
    }
    if (status && status !== 'all') {
      conditions.push(eq(applications.applicationStatus, status));
    }

    const rows =
      conditions.length > 0
        ? db.select().from(applications).where(and(...conditions)).orderBy(desc(applications.id)).all()
        : db.select().from(applications).orderBy(desc(applications.id)).all();

    res.json({
      applications: rows.map((r) => {
        let parsedForm: Record<string, unknown> = {};
        try {
          parsedForm = JSON.parse(r.formData);
        } catch {
          parsedForm = {};
        }
        return {
          ...r,
          formDataParsed: parsedForm,
        };
      }),
    });
  });

  router.patch('/admin/applications/:id', (req, res) => {
    const id = Number(req.params.id);
    const applicationStatus = sanitizeText(req.body?.applicationStatus, 30);
    const internalNotes = sanitizeText(req.body?.internalNotes, 1000);
    const allowed = ['new', 'under_review', 'shortlisted', 'approved', 'rejected'];

    if (!Number.isInteger(id) || !allowed.includes(applicationStatus)) {
      res.status(400).json({ error: 'সঠিক আবেদন স্ট্যাটাস নির্বাচন করুন।' });
      return;
    }

    const now = new Date().toISOString();
    const updated = db
      .update(applications)
      .set({
        applicationStatus,
        internalNotes,
        updatedAt: now,
      })
      .where(eq(applications.id, id))
      .returning()
      .get();

    if (!updated) {
      res.status(404).json({ error: 'আবেদন পাওয়া যায়নি।' });
      return;
    }
    res.json({ application: updated });
  });

  router.get('/admin/applications/:id/cv', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ আইডি।' });
      return;
    }
    const appRow = db.select().from(applications).where(eq(applications.id, id)).get();
    if (!appRow || !appRow.cvFilePath) {
      res.status(404).json({ error: 'সিভি ফাইল পাওয়া যায়নি।' });
      return;
    }

    const safeBase = path.resolve(CV_UPLOAD_DIR);
    const targetPath = path.resolve(safeBase, path.basename(appRow.cvFilePath));
    if (!targetPath.startsWith(safeBase + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'সিভি ফাইল পাওয়া যায়নি।' });
      return;
    }

    res.download(targetPath, `${appRow.applicationNumber}-CV${path.extname(targetPath)}`);
  });

  // Company Settings
  router.get('/admin/settings', (_req, res) => {
    res.json({ settings: getAllSettingsMap() });
  });

  router.put('/admin/settings', (req, res) => {
    const incoming = req.body?.settings;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'সঠিক সেটিংস তথ্য প্রদান করুন।' });
      return;
    }

    const allowedKeys = new Set([
      'company_name',
      'logo_url',
      'address',
      'phone',
      'email',
      'grocery_whatsapp',
      'wholesale_whatsapp',
      'job_contact',
      'investment_contact',
      'partnership_contact',
      'facebook_url',
      'instagram_url',
      'linkedin_url',
      'tiktok_url',
      'about_intro',
      'about_history',
      'about_mission',
      'about_vision',
      'about_grocery',
      'about_wholesale',
      'about_why_us',
    ]);

    const now = new Date().toISOString();
    const upsert = sqlite.prepare(
      `INSERT INTO company_settings (setting_key, setting_value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
    );

    const urlKeys = new Set(['logo_url', 'facebook_url', 'instagram_url', 'linkedin_url', 'tiktok_url']);
    sqlite.transaction(() => {
      for (const [key, rawVal] of Object.entries(incoming)) {
        if (!allowedKeys.has(key)) continue;
        let cleanVal = sanitizeText(rawVal, 3000);
        if (urlKeys.has(key)) {
          cleanVal = sanitizeSafeUrl(cleanVal);
        }
        upsert.run(key, cleanVal, now);
      }
    })();

    res.json({ settings: getAllSettingsMap() });
  });

  // =========================================================
  // MULTI-ACCOUNT SOCIAL MEDIA INTEGRATION (Facebook Pages + TikTok)
  // =========================================================
  router.get('/admin/social/status', (_req, res) => {
    const metaCfg = getMetaAppConfig();
    const tiktokClientKey = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
    const tiktokClientSecret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();

    const rawAccounts = db
      .select({
        id: socialAccounts.id,
        platform: socialAccounts.platform,
        accountId: socialAccounts.accountId,
        accountName: socialAccounts.accountName,
        accountHandle: socialAccounts.accountHandle,
        avatarUrl: socialAccounts.avatarUrl,
        tokenExpiresAt: socialAccounts.tokenExpiresAt,
        scope: socialAccounts.scope,
        autoSyncEnabled: socialAccounts.autoSyncEnabled,
        syncIntervalMinutes: socialAccounts.syncIntervalMinutes,
        lastSyncedAt: socialAccounts.lastSyncedAt,
        lastSyncError: socialAccounts.lastSyncError,
        authStatus: socialAccounts.authStatus,
        createdAt: socialAccounts.createdAt,
        updatedAt: socialAccounts.updatedAt,
      })
      .from(socialAccounts)
      .orderBy(asc(socialAccounts.platform), asc(socialAccounts.id))
      .all();

    const videoCountRows = sqlite
      .prepare(`SELECT social_account_id as socialAccountId, COUNT(*) as cnt FROM social_videos GROUP BY social_account_id`)
      .all() as Array<{ socialAccountId: number; cnt: number }>;
    const videoCountMap = new Map<number, number>(videoCountRows.map((r) => [r.socialAccountId, r.cnt]));

    const accounts = rawAccounts.map((a) => ({
      ...a,
      videoCount: videoCountMap.get(a.id) ?? 0,
    }));

    const videos = db
      .select({
        id: socialVideos.id,
        socialAccountId: socialVideos.socialAccountId,
        platform: socialVideos.platform,
        platformVideoId: socialVideos.platformVideoId,
        accountName: socialAccounts.accountName,
        accountHandle: socialAccounts.accountHandle,
        title: socialVideos.title,
        description: socialVideos.description,
        embedUrl: socialVideos.embedUrl,
        permalinkUrl: socialVideos.permalinkUrl,
        thumbnailUrl: socialVideos.thumbnailUrl,
        publishedAt: socialVideos.publishedAt,
        fetchedAt: socialVideos.fetchedAt,
        isVisible: socialVideos.isVisible,
        isFeatured: socialVideos.isFeatured,
        displayOrder: socialVideos.displayOrder,
      })
      .from(socialVideos)
      .innerJoin(socialAccounts, eq(socialVideos.socialAccountId, socialAccounts.id))
      .orderBy(desc(socialVideos.isFeatured), asc(socialVideos.displayOrder), desc(socialVideos.publishedAt))
      .all();

    const syncLogs = db
      .select({
        id: socialSyncLogs.id,
        socialAccountId: socialSyncLogs.socialAccountId,
        platform: socialSyncLogs.platform,
        accountName: socialAccounts.accountName,
        syncType: socialSyncLogs.syncType,
        status: socialSyncLogs.status,
        videosSynced: socialSyncLogs.videosSynced,
        errorMessage: socialSyncLogs.errorMessage,
        startedAt: socialSyncLogs.startedAt,
        finishedAt: socialSyncLogs.finishedAt,
      })
      .from(socialSyncLogs)
      .innerJoin(socialAccounts, eq(socialSyncLogs.socialAccountId, socialAccounts.id))
      .orderBy(desc(socialSyncLogs.id))
      .limit(40)
      .all();

    res.json({
      accounts,
      videos,
      syncLogs,
      envStatus: {
        metaOAuthConfigured: Boolean(metaCfg.appId && metaCfg.appSecret),
        metaWebhookConfigured: Boolean(metaCfg.appSecret && metaCfg.verifyToken),
        tiktokOAuthConfigured: Boolean(tiktokClientKey && tiktokClientSecret),
      },
      callbackUrls: {
        appBaseUrl: getAppBaseUrl(),
        facebookRedirectUri: getMetaRedirectUri(),
        tiktokRedirectUri: getTikTokRedirectUri(),
        facebookWebhookUrl: getMetaWebhookCallbackUrl(),
        facebookWebhookPath: '/api/webhooks/facebook',
      },
    });
  });

  router.get('/admin/social/facebook/auth-url', (req: AuthenticatedRequest, res) => {
    const { appId, appSecret } = getMetaAppConfig();
    if (!appId || !appSecret) {
      res.status(400).json({
        error: 'META_APP_ID এবং META_APP_SECRET সার্ভারে কনফিগার করা নেই।',
      });
      return;
    }

    const redirectUri = getMetaRedirectUri();
    const uriCheck = validateRedirectUriConfig(redirectUri);
    if (!uriCheck.valid) {
      res.status(400).json({ error: uriCheck.reason || 'অবৈধ Facebook OAuth Redirect URI।' });
      return;
    }

    const { state, nonce } = createSocialOAuthState('facebook', req.admin?.username || 'admin');
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...getStateCookieOptions(req, redirectUri),
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      state,
      scope: 'pages_show_list,pages_read_engagement',
      response_type: 'code',
      auth_type: 'rerequest',
    });

    res.json({ url: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}` });
  });

  router.get('/admin/social/tiktok/auth-url', (req: AuthenticatedRequest, res) => {
    const clientKey = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
    const clientSecret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();
    if (!clientKey || !clientSecret) {
      res.status(400).json({
        error: 'TIKTOK_CLIENT_KEY এবং TIKTOK_CLIENT_SECRET সার্ভারে কনফিগার করা নেই।',
      });
      return;
    }

    const redirectUri = getTikTokRedirectUri();
    const uriCheck = validateRedirectUriConfig(redirectUri);
    if (!uriCheck.valid) {
      res.status(400).json({ error: uriCheck.reason || 'অবৈধ TikTok OAuth Redirect URI।' });
      return;
    }

    const { state, nonce, codeChallenge } = createSocialOAuthState('tiktok', req.admin?.username || 'admin');
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...getStateCookieOptions(req, redirectUri),
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_key: clientKey,
      scope: 'user.info.basic,video.list',
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    res.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
  });

  router.put('/admin/social/accounts/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ অ্যাকাউন্ট আইডি।' });
      return;
    }

    const existing = db.select().from(socialAccounts).where(eq(socialAccounts.id, id)).get();
    if (!existing) {
      res.status(404).json({ error: 'সোশ্যাল অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    const autoSyncEnabled =
      typeof req.body?.autoSyncEnabled === 'boolean' || typeof req.body?.autoSyncEnabled === 'number'
        ? req.body.autoSyncEnabled
          ? 1
          : 0
        : existing.autoSyncEnabled;
    const rawInterval = Number(req.body?.syncIntervalMinutes);
    const syncIntervalMinutes = Number.isInteger(rawInterval)
      ? Math.min(1440, Math.max(5, rawInterval))
      : existing.syncIntervalMinutes;
    const accountName =
      typeof req.body?.accountName === 'string' && sanitizeText(req.body.accountName, 120)
        ? sanitizeText(req.body.accountName, 120)
        : existing.accountName;

    db.update(socialAccounts)
      .set({
        accountName,
        autoSyncEnabled,
        syncIntervalMinutes,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(socialAccounts.id, id))
      .run();

    res.json({ ok: true });
  });

  router.post('/admin/social/accounts/:id/sync', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ অ্যাকাউন্ট আইডি।' });
      return;
    }

    const result = await syncSingleAccount(id, 'manual');
    res.json({ result });
  });

  router.post('/admin/social/accounts/:id/disconnect', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ অ্যাকাউন্ট আইডি।' });
      return;
    }

    const result = await disconnectSocialAccount(id);
    if (!result.ok) {
      res.status(404).json({ error: 'সোশ্যাল অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    res.json({ ok: true, remoteRevoked: result.remoteRevoked });
  });

  router.delete('/admin/social/accounts/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ অ্যাকাউন্ট আইডি।' });
      return;
    }

    const deleted = db.delete(socialAccounts).where(eq(socialAccounts.id, id)).run();
    if (deleted.changes === 0) {
      res.status(404).json({ error: 'সোশ্যাল অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    res.json({ ok: true });
  });

  router.post('/admin/social/sync', async (req, res) => {
    const rawPlatform = req.body?.platform;
    const platformFilter =
      rawPlatform === 'facebook' || rawPlatform === 'tiktok' ? rawPlatform : 'all';
    const results = await syncAllSocialAccounts(platformFilter, 'manual');
    res.json({ results });
  });

  router.patch('/admin/social/videos/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'অবৈধ ভিডিও আইডি।' });
      return;
    }

    const existing = db.select().from(socialVideos).where(eq(socialVideos.id, id)).get();
    if (!existing) {
      res.status(404).json({ error: 'ভিডিও পাওয়া যায়নি।' });
      return;
    }

    const isVisible =
      typeof req.body?.isVisible === 'boolean' || typeof req.body?.isVisible === 'number'
        ? req.body.isVisible
          ? 1
          : 0
        : existing.isVisible;
    const isFeatured =
      typeof req.body?.isFeatured === 'boolean' || typeof req.body?.isFeatured === 'number'
        ? req.body.isFeatured
          ? 1
          : 0
        : existing.isFeatured;
    const displayOrder = Number.isInteger(Number(req.body?.displayOrder))
      ? Number(req.body.displayOrder)
      : existing.displayOrder;

    db.update(socialVideos)
      .set({
        isVisible,
        isFeatured,
        displayOrder,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(socialVideos.id, id))
      .run();

    const updated = db
      .select({
        id: socialVideos.id,
        socialAccountId: socialVideos.socialAccountId,
        platform: socialVideos.platform,
        platformVideoId: socialVideos.platformVideoId,
        accountName: socialAccounts.accountName,
        accountHandle: socialAccounts.accountHandle,
        title: socialVideos.title,
        description: socialVideos.description,
        embedUrl: socialVideos.embedUrl,
        permalinkUrl: socialVideos.permalinkUrl,
        thumbnailUrl: socialVideos.thumbnailUrl,
        publishedAt: socialVideos.publishedAt,
        fetchedAt: socialVideos.fetchedAt,
        isVisible: socialVideos.isVisible,
        isFeatured: socialVideos.isFeatured,
        displayOrder: socialVideos.displayOrder,
      })
      .from(socialVideos)
      .innerJoin(socialAccounts, eq(socialVideos.socialAccountId, socialAccounts.id))
      .where(eq(socialVideos.id, id))
      .get();

    res.json({ video: updated });
  });

  // Backups Management
  router.get('/admin/backups', (_req, res) => {
    res.json({ backups: listDatabaseBackups() });
  });

  router.post('/admin/backups', async (_req, res) => {
    try {
      const backup = await createDatabaseBackup('manual');
      res.status(201).json({ backup, backups: listDatabaseBackups() });
    } catch (err) {
      console.error('Manual backup error:', err);
      res.status(500).json({ error: 'ব্যাকআপ তৈরি করা যায়নি।' });
    }
  });

  router.get('/admin/backups/:filename', (req, res) => {
    const filename = path.basename(req.params.filename || '');
    if (!filename.endsWith('.db')) {
      res.status(400).json({ error: 'অবৈধ ফাইল নাম।' });
      return;
    }
    const baseDir = path.resolve(BACKUP_DIR);
    const targetPath = path.resolve(baseDir, filename);
    if (!targetPath.startsWith(baseDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'ব্যাকআপ ফাইল পাওয়া যায়নি।' });
      return;
    }
    res.download(targetPath, filename);
  });

  return router;
}
