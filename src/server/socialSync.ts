import { and, eq, ne } from 'drizzle-orm';
import { db, sqlite } from '../db/index.ts';
import { socialAccounts, socialSyncLogs, socialVideos } from '../db/schema.ts';
import { decryptSecret, encryptSecret } from './crypto.ts';

const META_GRAPH_BASE = 'https://graph.facebook.com/v21.0';
const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2';

export type SocialAccountRow = typeof socialAccounts.$inferSelect;

export interface AccountSyncResult {
  accountRowId: number;
  platform: 'facebook' | 'tiktok';
  accountId: string;
  accountName: string;
  synced: number;
  error?: string;
}

function sanitizeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function buildFacebookPermalink(rawPermalink: unknown, videoId: string): string {
  if (typeof rawPermalink === 'string' && rawPermalink.trim()) {
    const p = rawPermalink.trim();
    if (p.startsWith('https://') || p.startsWith('http://')) return p;
    if (p.startsWith('/')) return `https://www.facebook.com${p}`;
  }
  return `https://www.facebook.com/watch/?v=${encodeURIComponent(videoId)}`;
}

function buildFacebookEmbedUrl(permalinkUrl: string): string {
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(permalinkUrl)}&show_text=false&width=360`;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  maxAttempts = 3
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
        const retryAfter = Number(res.headers.get('retry-after') || '0');
        const waitMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 10000) : 600 * attempt * attempt;
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Network request failed');
}

function recordSyncLog(input: {
  socialAccountId: number;
  platform: 'facebook' | 'tiktok';
  syncType: 'manual' | 'scheduled' | 'webhook' | 'oauth';
  status: 'success' | 'error' | 'partial';
  videosSynced: number;
  errorMessage?: string;
  startedAt: string;
}) {
  const finishedAt = new Date().toISOString();
  db.insert(socialSyncLogs)
    .values({
      socialAccountId: input.socialAccountId,
      platform: input.platform,
      syncType: input.syncType,
      status: input.status,
      videosSynced: input.videosSynced,
      errorMessage: (input.errorMessage || '').slice(0, 600),
      startedAt: input.startedAt,
      finishedAt,
    })
    .run();
}

function upsertSocialVideo(input: {
  socialAccountId: number;
  platform: 'facebook' | 'tiktok';
  platformVideoId: string;
  title: string;
  description: string;
  embedUrl: string;
  permalinkUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
}) {
  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO social_videos (
         social_account_id, platform, platform_video_id, title, description,
         embed_url, permalink_url, thumbnail_url, published_at, fetched_at,
         is_visible, is_featured, display_order, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, ?, ?)
       ON CONFLICT(platform, social_account_id, platform_video_id) DO UPDATE SET
         title = CASE WHEN excluded.title != '' THEN excluded.title ELSE social_videos.title END,
         description = CASE WHEN excluded.description != '' THEN excluded.description ELSE social_videos.description END,
         embed_url = CASE WHEN excluded.embed_url != '' THEN excluded.embed_url ELSE social_videos.embed_url END,
         permalink_url = excluded.permalink_url,
         thumbnail_url = CASE WHEN excluded.thumbnail_url != '' THEN excluded.thumbnail_url ELSE social_videos.thumbnail_url END,
         published_at = excluded.published_at,
         fetched_at = excluded.fetched_at,
         updated_at = excluded.updated_at`
    )
    .run(
      input.socialAccountId,
      input.platform,
      input.platformVideoId,
      input.title.slice(0, 240),
      input.description.slice(0, 1200),
      sanitizeExternalUrl(input.embedUrl),
      sanitizeExternalUrl(input.permalinkUrl),
      sanitizeExternalUrl(input.thumbnailUrl),
      input.publishedAt,
      now,
      now,
      now
    );
}

export function getMetaAppConfig(): {
  appId: string;
  appSecret: string;
  verifyToken: string;
} {
  return {
    appId: (process.env['META_APP_ID'] || '').trim(),
    appSecret: (process.env['META_APP_SECRET'] || '').trim(),
    verifyToken: (process.env['META_WEBHOOK_VERIFY_TOKEN'] || '').trim(),
  };
}

function getFacebookAccountToken(account: SocialAccountRow): string {
  if (account.authStatus === 'disconnected') return '';
  if (account.accessTokenEnc) {
    return decryptSecret(account.accessTokenEnc);
  }
  return '';
}

interface MetaVideoNode {
  id?: string;
  title?: string;
  description?: string;
  permalink_url?: string;
  picture?: string;
  created_time?: string;
  published?: boolean;
  privacy?: { value?: string };
  thumbnails?: { data?: Array<{ uri?: string; is_preferred?: boolean }> };
}

function isEligiblePublicFacebookVideo(node: MetaVideoNode): boolean {
  if (!node.id) return false;
  if (node.published === false) return false;
  const privacyVal = node.privacy?.value;
  if (privacyVal && privacyVal !== 'EVERYONE') return false;
  return true;
}

function pickBestMetaThumbnail(node: MetaVideoNode): string {
  const thumbs = node.thumbnails?.data;
  if (Array.isArray(thumbs) && thumbs.length > 0) {
    const preferred = thumbs.find((t) => t.is_preferred && t.uri);
    if (preferred?.uri) return preferred.uri;
    const first = thumbs.find((t) => t.uri);
    if (first?.uri) return first.uri;
  }
  return node.picture || '';
}

export async function fetchAndStoreFacebookVideo(
  socialAccountId: number,
  videoId: string,
  pageAccessToken: string
): Promise<boolean> {
  const url = new URL(`${META_GRAPH_BASE}/${encodeURIComponent(videoId)}`);
  url.searchParams.set('fields', 'id,title,description,permalink_url,picture,thumbnails,created_time,privacy,published');
  url.searchParams.set('access_token', pageAccessToken);

  const res = await fetchWithRetry(url.toString());
  const data = (await res.json()) as MetaVideoNode & { error?: { message?: string; code?: number } };

  if (!res.ok || data.error) {
    const errMsg = data.error?.message || `Meta Graph API HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  if (!isEligiblePublicFacebookVideo(data)) {
    return false;
  }

  const permalinkUrl = buildFacebookPermalink(data.permalink_url, data.id!);
  upsertSocialVideo({
    socialAccountId,
    platform: 'facebook',
    platformVideoId: data.id!,
    title: (data.title || data.description || 'Facebook Page Video').trim(),
    description: (data.description || '').trim(),
    embedUrl: buildFacebookEmbedUrl(permalinkUrl),
    permalinkUrl,
    thumbnailUrl: pickBestMetaThumbnail(data),
    publishedAt: data.created_time ? new Date(data.created_time).toISOString() : new Date().toISOString(),
  });
  return true;
}

export async function exchangeFacebookOAuthCode(
  code: string,
  redirectUri: string
): Promise<{ connectedPages: number; pageNames: string[] }> {
  const { appId, appSecret } = getMetaAppConfig();
  if (!appId || !appSecret) {
    throw new Error('META_APP_ID এবং META_APP_SECRET সার্ভারে কনফিগার করা নেই।');
  }

  // 1. Exchange authorization code for short-lived User Access Token
  const tokenUrl = new URL(`${META_GRAPH_BASE}/oauth/access_token`);
  tokenUrl.searchParams.set('client_id', appId);
  tokenUrl.searchParams.set('redirect_uri', redirectUri);
  tokenUrl.searchParams.set('client_secret', appSecret);
  tokenUrl.searchParams.set('code', code);

  const tokenRes = await fetchWithRetry(tokenUrl.toString());
  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    error?: { message?: string };
  };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error?.message || 'Facebook OAuth token exchange failed');
  }

  let userToken = tokenJson.access_token;

  // 2. Exchange for Long-Lived User Token so /me/accounts yields non-expiring Page Tokens
  try {
    const llUrl = new URL(`${META_GRAPH_BASE}/oauth/access_token`);
    llUrl.searchParams.set('grant_type', 'fb_exchange_token');
    llUrl.searchParams.set('client_id', appId);
    llUrl.searchParams.set('client_secret', appSecret);
    llUrl.searchParams.set('fb_exchange_token', userToken);
    const llRes = await fetchWithRetry(llUrl.toString(), {}, 2);
    const llJson = (await llRes.json()) as { access_token?: string };
    if (llRes.ok && llJson.access_token) {
      userToken = llJson.access_token;
    }
  } catch {
    // Non-fatal fallback to short-lived user token
  }

  // 3. Fetch all Facebook Pages managed by the user
  const pagesUrl = new URL(`${META_GRAPH_BASE}/me/accounts`);
  pagesUrl.searchParams.set('fields', 'id,name,username,access_token,picture{url}');
  pagesUrl.searchParams.set('limit', '100');
  pagesUrl.searchParams.set('access_token', userToken);

  const pagesRes = await fetchWithRetry(pagesUrl.toString());
  const pagesJson = (await pagesRes.json()) as {
    data?: Array<{
      id?: string;
      name?: string;
      username?: string;
      access_token?: string;
      picture?: { data?: { url?: string } };
    }>;
    error?: { message?: string };
  };

  if (!pagesRes.ok || pagesJson.error) {
    throw new Error(pagesJson.error?.message || 'Facebook Pages তালিকা আনা যায়নি।');
  }

  const pages = Array.isArray(pagesJson.data)
    ? pagesJson.data.filter((p) => p.id && p.access_token)
    : [];
  if (pages.length === 0) {
    throw new Error('কোনো অনুমোদিত Facebook Page পাওয়া যায়নি। অনুগ্রহ করে অন্তত একটি Page নির্বাচন করুন।');
  }

  const now = new Date().toISOString();
  const pageNames: string[] = [];
  const connectedRowIds: number[] = [];

  for (const page of pages) {
    const pageId = page.id!.trim();
    const pageName = (page.name || `Facebook Page ${pageId}`).trim();
    const handle = page.username ? `@${page.username.trim()}` : '';
    const avatarUrl = sanitizeExternalUrl(page.picture?.data?.url);
    const encToken = encryptSecret(page.access_token!);

    sqlite
      .prepare(
        `INSERT INTO social_accounts (
           platform, account_id, account_name, account_handle, avatar_url,
           access_token_enc, refresh_token_enc, token_expires_at, scope,
           auto_sync_enabled, sync_interval_minutes, last_synced_at, last_sync_error,
           auth_status, created_at, updated_at
         ) VALUES ('facebook', ?, ?, ?, ?, ?, '', '', 'pages_show_list,pages_read_engagement', 1, 30, '', '', 'connected', ?, ?)
         ON CONFLICT(platform, account_id) DO UPDATE SET
           account_name = excluded.account_name,
           account_handle = CASE WHEN excluded.account_handle != '' THEN excluded.account_handle ELSE social_accounts.account_handle END,
           avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE social_accounts.avatar_url END,
           access_token_enc = excluded.access_token_enc,
           scope = excluded.scope,
           auth_status = 'connected',
           last_sync_error = '',
           updated_at = excluded.updated_at`
      )
      .run(pageId, pageName, handle, avatarUrl, encToken, now, now);

    const row = db
      .select({ id: socialAccounts.id })
      .from(socialAccounts)
      .where(and(eq(socialAccounts.platform, 'facebook'), eq(socialAccounts.accountId, pageId)))
      .get();

    if (row) {
      connectedRowIds.push(row.id);
      pageNames.push(pageName);
      recordSyncLog({
        socialAccountId: row.id,
        platform: 'facebook',
        syncType: 'oauth',
        status: 'success',
        videosSynced: 0,
        startedAt: now,
      });

      // Best-effort subscribe Page to App Webhook for feed/videos
      try {
        const subUrl = new URL(`${META_GRAPH_BASE}/${encodeURIComponent(pageId)}/subscribed_apps`);
        subUrl.searchParams.set('subscribed_fields', 'feed,videos');
        subUrl.searchParams.set('access_token', page.access_token!);
        const subRes = await fetchWithRetry(subUrl.toString(), { method: 'POST' }, 1);
        if (!subRes.ok) {
          const subText = await subRes.text();
          console.warn(`Facebook Page ${pageId} webhook subscription returned ${subRes.status}:`, subText);
        }
      } catch (err) {
        console.warn(`Facebook Page ${pageId} webhook subscription skipped:`, err);
      }
    }
  }

  // Trigger initial sync per newly connected Page independently
  for (const rowId of connectedRowIds) {
    await syncFacebookAccount(rowId, 'oauth');
  }

  return { connectedPages: connectedRowIds.length, pageNames };
}

export async function syncFacebookAccount(
  socialAccountRowId: number,
  syncType: 'manual' | 'scheduled' | 'webhook' | 'oauth' = 'manual'
): Promise<AccountSyncResult> {
  const startedAt = new Date().toISOString();
  const account = db
    .select()
    .from(socialAccounts)
    .where(and(eq(socialAccounts.id, socialAccountRowId), eq(socialAccounts.platform, 'facebook')))
    .get();

  if (!account) {
    return {
      accountRowId: socialAccountRowId,
      platform: 'facebook',
      accountId: '',
      accountName: 'Unknown Page',
      synced: 0,
      error: 'Facebook Page অ্যাকাউন্ট পাওয়া যায়নি।',
    };
  }

  const pageAccessToken = getFacebookAccountToken(account);
  if (!pageAccessToken) {
    const errMsg =
      account.authStatus === 'disconnected'
        ? 'এই Facebook Page সংযোগ বিচ্ছিন্ন অবস্থায় রয়েছে।'
        : 'Facebook Page অ্যাক্সেস টোকেন অনুপস্থিত। অনুগ্রহ করে পুনরায় সংযোগ করুন।';
    recordSyncLog({
      socialAccountId: account.id,
      platform: 'facebook',
      syncType,
      status: 'error',
      videosSynced: 0,
      errorMessage: errMsg,
      startedAt,
    });
    return {
      accountRowId: account.id,
      platform: 'facebook',
      accountId: account.accountId,
      accountName: account.accountName || account.accountId,
      synced: 0,
      error: errMsg,
    };
  }

  try {
    const url = new URL(`${META_GRAPH_BASE}/${encodeURIComponent(account.accountId)}/videos`);
    url.searchParams.set(
      'fields',
      'id,title,description,permalink_url,picture,thumbnails,created_time,privacy,published'
    );
    url.searchParams.set('limit', '25');
    url.searchParams.set('access_token', pageAccessToken);

    const res = await fetchWithRetry(url.toString());
    const data = (await res.json()) as {
      data?: MetaVideoNode[];
      error?: { message?: string; code?: number };
    };

    const finishedAt = new Date().toISOString();
    if (!res.ok || data.error) {
      const code = data.error?.code;
      const isExpired = res.status === 401 || code === 190;
      const errMsg = data.error?.message || `Facebook API error (${res.status})`;
      db.update(socialAccounts)
        .set({
          authStatus: isExpired ? 'expired' : 'error',
          lastSyncError: errMsg,
          updatedAt: finishedAt,
        })
        .where(eq(socialAccounts.id, account.id))
        .run();

      recordSyncLog({
        socialAccountId: account.id,
        platform: 'facebook',
        syncType,
        status: 'error',
        videosSynced: 0,
        errorMessage: errMsg,
        startedAt,
      });

      return {
        accountRowId: account.id,
        platform: 'facebook',
        accountId: account.accountId,
        accountName: account.accountName || account.accountId,
        synced: 0,
        error: errMsg,
      };
    }

    let syncedCount = 0;
    const list = Array.isArray(data.data) ? data.data : [];
    for (const node of list) {
      if (!isEligiblePublicFacebookVideo(node)) continue;
      const permalinkUrl = buildFacebookPermalink(node.permalink_url, node.id!);
      upsertSocialVideo({
        socialAccountId: account.id,
        platform: 'facebook',
        platformVideoId: node.id!,
        title: (node.title || node.description || `${account.accountName || 'Facebook'} Video`).trim(),
        description: (node.description || '').trim(),
        embedUrl: buildFacebookEmbedUrl(permalinkUrl),
        permalinkUrl,
        thumbnailUrl: pickBestMetaThumbnail(node),
        publishedAt: node.created_time ? new Date(node.created_time).toISOString() : finishedAt,
      });
      syncedCount++;
    }

    db.update(socialAccounts)
      .set({
        authStatus: 'connected',
        lastSyncedAt: finishedAt,
        lastSyncError: '',
        updatedAt: finishedAt,
      })
      .where(eq(socialAccounts.id, account.id))
      .run();

    recordSyncLog({
      socialAccountId: account.id,
      platform: 'facebook',
      syncType,
      status: 'success',
      videosSynced: syncedCount,
      startedAt,
    });

    return {
      accountRowId: account.id,
      platform: 'facebook',
      accountId: account.accountId,
      accountName: account.accountName || account.accountId,
      synced: syncedCount,
    };
  } catch (err) {
    const finishedAt = new Date().toISOString();
    const errMsg = err instanceof Error ? err.message : 'Facebook sync failed';
    db.update(socialAccounts)
      .set({
        authStatus: 'error',
        lastSyncError: errMsg,
        updatedAt: finishedAt,
      })
      .where(eq(socialAccounts.id, account.id))
      .run();

    recordSyncLog({
      socialAccountId: account.id,
      platform: 'facebook',
      syncType,
      status: 'error',
      videosSynced: 0,
      errorMessage: errMsg,
      startedAt,
    });

    return {
      accountRowId: account.id,
      platform: 'facebook',
      accountId: account.accountId,
      accountName: account.accountName || account.accountId,
      synced: 0,
      error: errMsg,
    };
  }
}

export async function processFacebookWebhookPayload(
  payload: unknown
): Promise<{ processed: number; skippedDuplicates: number }> {
  if (!payload || typeof payload !== 'object') return { processed: 0, skippedDuplicates: 0 };
  const body = payload as {
    object?: string;
    entry?: Array<{
      id?: string;
      time?: number;
      changes?: Array<{
        field?: string;
        value?: {
          item?: string;
          verb?: string;
          video_id?: string;
          post_id?: string;
          published?: number | boolean;
        };
      }>;
    }>;
  };

  if (body.object !== 'page' || !Array.isArray(body.entry)) {
    return { processed: 0, skippedDuplicates: 0 };
  }

  let processed = 0;
  let skippedDuplicates = 0;

  for (const entry of body.entry) {
    const pageId = (entry.id || '').trim();
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    const matchingAccount = pageId
      ? db
          .select()
          .from(socialAccounts)
          .where(and(eq(socialAccounts.platform, 'facebook'), eq(socialAccounts.accountId, pageId)))
          .get()
      : undefined;

    for (const change of changes) {
      const field = change.field || '';
      const val = change.value;
      if (!val) continue;

      const videoId =
        typeof val.video_id === 'string' && val.video_id.trim()
          ? val.video_id.trim()
          : field === 'videos' && typeof val.post_id === 'string'
            ? val.post_id.trim()
            : '';

      if (!videoId) continue;

      const verb = val.verb || 'add';
      const eventKey = `fb:${pageId}:${field}:${videoId}:${verb}:${entry.time || 0}`;

      const insertResult = sqlite
        .prepare(
          `INSERT OR IGNORE INTO social_webhook_events (platform, event_key, video_id, status, received_at)
           VALUES ('facebook', ?, ?, 'received', ?)`
        )
        .run(eventKey, videoId, new Date().toISOString());

      if (insertResult.changes === 0) {
        skippedDuplicates++;
        continue;
      }

      if (verb === 'remove' || verb === 'delete') {
        if (matchingAccount) {
          db.update(socialVideos)
            .set({ isVisible: 0, updatedAt: new Date().toISOString() })
            .where(
              and(
                eq(socialVideos.socialAccountId, matchingAccount.id),
                eq(socialVideos.platformVideoId, videoId)
              )
            )
            .run();
        } else {
          db.update(socialVideos)
            .set({ isVisible: 0, updatedAt: new Date().toISOString() })
            .where(and(eq(socialVideos.platform, 'facebook'), eq(socialVideos.platformVideoId, videoId)))
            .run();
        }
        sqlite
          .prepare(`UPDATE social_webhook_events SET status = 'hidden' WHERE event_key = ?`)
          .run(eventKey);
        processed++;
        continue;
      }

      if (!matchingAccount) {
        sqlite
          .prepare(`UPDATE social_webhook_events SET status = 'unknown_page' WHERE event_key = ?`)
          .run(eventKey);
        continue;
      }

      const pageToken = getFacebookAccountToken(matchingAccount);
      if (!pageToken) {
        sqlite
          .prepare(`UPDATE social_webhook_events SET status = 'missing_token' WHERE event_key = ?`)
          .run(eventKey);
        continue;
      }

      const startedAt = new Date().toISOString();
      try {
        const stored = await fetchAndStoreFacebookVideo(matchingAccount.id, videoId, pageToken);
        const nowIso = new Date().toISOString();
        sqlite
          .prepare(`UPDATE social_webhook_events SET status = ? WHERE event_key = ?`)
          .run(stored ? 'processed' : 'skipped_ineligible', eventKey);

        if (stored) {
          processed++;
          db.update(socialAccounts)
            .set({
              authStatus: 'connected',
              lastSyncedAt: nowIso,
              lastSyncError: '',
              updatedAt: nowIso,
            })
            .where(eq(socialAccounts.id, matchingAccount.id))
            .run();
          recordSyncLog({
            socialAccountId: matchingAccount.id,
            platform: 'facebook',
            syncType: 'webhook',
            status: 'success',
            videosSynced: 1,
            startedAt,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Webhook fetch failed';
        console.error(`Facebook webhook video fetch error (Page ${pageId}):`, err);
        sqlite
          .prepare(`UPDATE social_webhook_events SET status = 'fetch_error' WHERE event_key = ?`)
          .run(eventKey);
        recordSyncLog({
          socialAccountId: matchingAccount.id,
          platform: 'facebook',
          syncType: 'webhook',
          status: 'error',
          videosSynced: 0,
          errorMessage: msg,
          startedAt,
        });
      }
    }
  }

  return { processed, skippedDuplicates };
}

// =====================================================================
// TIKTOK MULTI-ACCOUNT LOGIN KIT + DISPLAY API /v2/video/list/
// =====================================================================

interface TikTokTokenResponse {
  access_token?: string;
  expires_in?: number;
  open_id?: string;
  refresh_expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

export async function exchangeTikTokOAuthCode(
  code: string,
  codeVerifier: string,
  redirectUri: string
): Promise<{ accountId: string; accountName: string }> {
  const clientKey = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
  const clientSecret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();
  if (!clientKey || !clientSecret) {
    throw new Error('TIKTOK_CLIENT_KEY অথবা TIKTOK_CLIENT_SECRET সার্ভারে কনফিগার করা নেই।');
  }

  const tokenRes = await fetchWithRetry(`${TIKTOK_API_BASE}/oauth/token/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cache-Control': 'no-cache',
    },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
  });

  const data = (await tokenRes.json()) as TikTokTokenResponse;
  if (!tokenRes.ok || !data.access_token || !data.open_id) {
    throw new Error(data.error_description || data.error || 'TikTok token exchange failed');
  }

  const expiresAt = new Date(Date.now() + (data.expires_in || 86400) * 1000).toISOString();
  let accountName = `TikTok (${data.open_id.slice(0, 8)})`;
  let accountHandle = '';
  let avatarUrl = '';

  try {
    const profileRes = await fetchWithRetry(
      `${TIKTOK_API_BASE}/user/info/?fields=open_id,display_name,username,avatar_url`,
      {
        headers: { Authorization: `Bearer ${data.access_token}` },
      },
      2
    );
    if (profileRes.ok) {
      const pJson = (await profileRes.json()) as {
        data?: { user?: { display_name?: string; username?: string; avatar_url?: string } };
      };
      const u = pJson.data?.user;
      if (u?.display_name) accountName = u.display_name.trim();
      if (u?.username) accountHandle = `@${u.username.trim()}`;
      if (!u?.display_name && u?.username) accountName = accountHandle;
      if (u?.avatar_url) avatarUrl = sanitizeExternalUrl(u.avatar_url);
    }
  } catch {
    // Non-blocking: profile details are optional
  }

  const now = new Date().toISOString();
  const encAccess = encryptSecret(data.access_token);
  const encRefresh = data.refresh_token ? encryptSecret(data.refresh_token) : '';

  sqlite
    .prepare(
      `INSERT INTO social_accounts (
         platform, account_id, account_name, account_handle, avatar_url,
         access_token_enc, refresh_token_enc, token_expires_at, scope,
         auto_sync_enabled, sync_interval_minutes, last_synced_at, last_sync_error,
         auth_status, created_at, updated_at
       ) VALUES ('tiktok', ?, ?, ?, ?, ?, ?, ?, ?, 1, 30, '', '', 'connected', ?, ?)
       ON CONFLICT(platform, account_id) DO UPDATE SET
         account_name = excluded.account_name,
         account_handle = CASE WHEN excluded.account_handle != '' THEN excluded.account_handle ELSE social_accounts.account_handle END,
         avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE social_accounts.avatar_url END,
         access_token_enc = excluded.access_token_enc,
         refresh_token_enc = CASE WHEN excluded.refresh_token_enc != '' THEN excluded.refresh_token_enc ELSE social_accounts.refresh_token_enc END,
         token_expires_at = excluded.token_expires_at,
         scope = excluded.scope,
         auth_status = 'connected',
         last_sync_error = '',
         updated_at = excluded.updated_at`
    )
    .run(
      data.open_id,
      accountName,
      accountHandle,
      avatarUrl,
      encAccess,
      encRefresh,
      expiresAt,
      data.scope || 'user.info.basic,video.list',
      now,
      now
    );

  const row = db
    .select()
    .from(socialAccounts)
    .where(and(eq(socialAccounts.platform, 'tiktok'), eq(socialAccounts.accountId, data.open_id)))
    .get();

  if (row) {
    recordSyncLog({
      socialAccountId: row.id,
      platform: 'tiktok',
      syncType: 'oauth',
      status: 'success',
      videosSynced: 0,
      startedAt: now,
    });
    await syncTikTokAccount(row.id, 'oauth');
  }

  return { accountId: data.open_id, accountName };
}

async function ensureFreshTikTokToken(account: SocialAccountRow): Promise<string | null> {
  if (!account.accessTokenEnc) return null;

  const currentToken = decryptSecret(account.accessTokenEnc);
  const refreshToken = decryptSecret(account.refreshTokenEnc);
  const expiresMs = account.tokenExpiresAt ? Date.parse(account.tokenExpiresAt) : 0;
  const needsRefresh = !currentToken || (expiresMs > 0 && expiresMs - Date.now() < 5 * 60 * 1000);

  if (!needsRefresh) return currentToken;

  if (!refreshToken) {
    db.update(socialAccounts)
      .set({
        authStatus: 'expired',
        lastSyncError: 'TikTok অ্যাক্সেস টোকেনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় সংযোগ করুন।',
        updatedAt: new Date().toISOString(),
      })
      .where(eq(socialAccounts.id, account.id))
      .run();
    return null;
  }

  const clientKey = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
  const clientSecret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();
  if (!clientKey || !clientSecret) return null;

  try {
    const refreshRes = await fetchWithRetry(`${TIKTOK_API_BASE}/oauth/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });

    const data = (await refreshRes.json()) as TikTokTokenResponse;
    if (!refreshRes.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'TikTok token refresh failed');
    }

    const now = new Date().toISOString();
    const newExpiry = new Date(Date.now() + (data.expires_in || 86400) * 1000).toISOString();
    db.update(socialAccounts)
      .set({
        accessTokenEnc: encryptSecret(data.access_token),
        refreshTokenEnc: data.refresh_token ? encryptSecret(data.refresh_token) : account.refreshTokenEnc,
        tokenExpiresAt: newExpiry,
        authStatus: 'connected',
        lastSyncError: '',
        updatedAt: now,
      })
      .where(eq(socialAccounts.id, account.id))
      .run();

    return data.access_token;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TikTok token expired';
    db.update(socialAccounts)
      .set({
        authStatus: 'expired',
        lastSyncError: msg,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(socialAccounts.id, account.id))
      .run();
    return null;
  }
}

export async function syncTikTokAccount(
  socialAccountRowId: number,
  syncType: 'manual' | 'scheduled' | 'webhook' | 'oauth' = 'manual'
): Promise<AccountSyncResult> {
  const startedAt = new Date().toISOString();
  const account = db
    .select()
    .from(socialAccounts)
    .where(and(eq(socialAccounts.id, socialAccountRowId), eq(socialAccounts.platform, 'tiktok')))
    .get();

  if (!account) {
    return {
      accountRowId: socialAccountRowId,
      platform: 'tiktok',
      accountId: '',
      accountName: 'Unknown TikTok',
      synced: 0,
      error: 'TikTok অ্যাকাউন্ট পাওয়া যায়নি।',
    };
  }

  if (account.authStatus === 'disconnected' || !account.accessTokenEnc) {
    const errMsg = 'TikTok অ্যাকাউন্ট সংযোগ বিচ্ছিন্ন অবস্থায় রয়েছে বা টোকেন অনুপস্থিত।';
    recordSyncLog({
      socialAccountId: account.id,
      platform: 'tiktok',
      syncType,
      status: 'error',
      videosSynced: 0,
      errorMessage: errMsg,
      startedAt,
    });
    return {
      accountRowId: account.id,
      platform: 'tiktok',
      accountId: account.accountId,
      accountName: account.accountName || account.accountHandle || account.accountId,
      synced: 0,
      error: errMsg,
    };
  }

  const accessToken = await ensureFreshTikTokToken(account);
  if (!accessToken) {
    const errMsg = 'TikTok টোকেন নবায়ন ব্যর্থ হয়েছে। অনুগ্রহ করে পুনরায় অনুমোদন দিন।';
    recordSyncLog({
      socialAccountId: account.id,
      platform: 'tiktok',
      syncType,
      status: 'error',
      videosSynced: 0,
      errorMessage: errMsg,
      startedAt,
    });
    return {
      accountRowId: account.id,
      platform: 'tiktok',
      accountId: account.accountId,
      accountName: account.accountName || account.accountHandle || account.accountId,
      synced: 0,
      error: errMsg,
    };
  }

  try {
    const res = await fetchWithRetry(
      `${TIKTOK_API_BASE}/video/list/?fields=id,title,video_description,cover_image_url,share_url,embed_link,create_time`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ max_count: 20 }),
      }
    );

    const json = (await res.json()) as {
      data?: {
        videos?: Array<{
          id?: string;
          title?: string;
          video_description?: string;
          cover_image_url?: string;
          share_url?: string;
          embed_link?: string;
          create_time?: number;
        }>;
      };
      error?: { code?: string; message?: string };
    };

    const finishedAt = new Date().toISOString();
    if (!res.ok || (json.error?.code && json.error.code !== 'ok')) {
      const isUnauthorized = res.status === 401 || json.error?.code === 'access_token_invalid';
      const errMsg = json.error?.message || `TikTok API HTTP ${res.status}`;
      db.update(socialAccounts)
        .set({
          authStatus: isUnauthorized ? 'expired' : 'error',
          lastSyncError: errMsg,
          updatedAt: finishedAt,
        })
        .where(eq(socialAccounts.id, account.id))
        .run();

      recordSyncLog({
        socialAccountId: account.id,
        platform: 'tiktok',
        syncType,
        status: 'error',
        videosSynced: 0,
        errorMessage: errMsg,
        startedAt,
      });

      return {
        accountRowId: account.id,
        platform: 'tiktok',
        accountId: account.accountId,
        accountName: account.accountName || account.accountHandle || account.accountId,
        synced: 0,
        error: errMsg,
      };
    }

    const videos = Array.isArray(json.data?.videos) ? json.data.videos : [];
    let syncedCount = 0;

    for (const v of videos) {
      if (!v.id || !v.share_url) continue;
      const publishedAt = v.create_time
        ? new Date(v.create_time * 1000).toISOString()
        : finishedAt;
      const embedUrl =
        sanitizeExternalUrl(v.embed_link) ||
        `https://www.tiktok.com/embed/v2/${encodeURIComponent(v.id)}`;

      upsertSocialVideo({
        socialAccountId: account.id,
        platform: 'tiktok',
        platformVideoId: v.id,
        title: (v.title || v.video_description || `${account.accountName || 'TikTok'} Video`).trim(),
        description: (v.video_description || '').trim(),
        embedUrl,
        permalinkUrl: v.share_url,
        thumbnailUrl: v.cover_image_url || '',
        publishedAt,
      });
      syncedCount++;
    }

    db.update(socialAccounts)
      .set({
        authStatus: 'connected',
        lastSyncedAt: finishedAt,
        lastSyncError: '',
        updatedAt: finishedAt,
      })
      .where(eq(socialAccounts.id, account.id))
      .run();

    recordSyncLog({
      socialAccountId: account.id,
      platform: 'tiktok',
      syncType,
      status: 'success',
      videosSynced: syncedCount,
      startedAt,
    });

    return {
      accountRowId: account.id,
      platform: 'tiktok',
      accountId: account.accountId,
      accountName: account.accountName || account.accountHandle || account.accountId,
      synced: syncedCount,
    };
  } catch (err) {
    const finishedAt = new Date().toISOString();
    const errMsg = err instanceof Error ? err.message : 'TikTok sync error';
    db.update(socialAccounts)
      .set({
        authStatus: 'error',
        lastSyncError: errMsg,
        updatedAt: finishedAt,
      })
      .where(eq(socialAccounts.id, account.id))
      .run();

    recordSyncLog({
      socialAccountId: account.id,
      platform: 'tiktok',
      syncType,
      status: 'error',
      videosSynced: 0,
      errorMessage: errMsg,
      startedAt,
    });

    return {
      accountRowId: account.id,
      platform: 'tiktok',
      accountId: account.accountId,
      accountName: account.accountName || account.accountHandle || account.accountId,
      synced: 0,
      error: errMsg,
    };
  }
}

const syncingAccountIds = new Set<number>();

export async function disconnectSocialAccount(
  accountRowId: number
): Promise<{ ok: boolean; remoteRevoked: boolean }> {
  const account = db.select().from(socialAccounts).where(eq(socialAccounts.id, accountRowId)).get();
  if (!account) {
    return { ok: false, remoteRevoked: false };
  }

  let remoteRevoked = false;
  const accessToken = account.accessTokenEnc ? decryptSecret(account.accessTokenEnc) : '';

  if (account.platform === 'facebook' && accessToken && account.accountId) {
    try {
      const unsubUrl = new URL(
        `${META_GRAPH_BASE}/${encodeURIComponent(account.accountId)}/subscribed_apps`
      );
      unsubUrl.searchParams.set('access_token', accessToken);
      const res = await fetchWithRetry(unsubUrl.toString(), { method: 'DELETE' }, 1);
      remoteRevoked = res.ok;
    } catch (err) {
      console.warn(`Facebook Page ${account.accountId} webhook unsubscribe failed:`, err);
    }
  } else if (account.platform === 'tiktok' && accessToken) {
    const clientKey = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
    const clientSecret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();
    if (clientKey && clientSecret) {
      try {
        const res = await fetchWithRetry(
          `${TIKTOK_API_BASE}/oauth/revoke/`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_key: clientKey,
              client_secret: clientSecret,
              token: accessToken,
            }),
          },
          1
        );
        remoteRevoked = res.ok;
      } catch (err) {
        console.warn(`TikTok account ${account.accountId} token revoke failed:`, err);
      }
    }
  }

  db.update(socialAccounts)
    .set({
      accessTokenEnc: '',
      refreshTokenEnc: '',
      tokenExpiresAt: '',
      autoSyncEnabled: 0,
      authStatus: 'disconnected',
      lastSyncError: '',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(socialAccounts.id, accountRowId))
    .run();

  return { ok: true, remoteRevoked };
}

export async function syncSingleAccount(
  accountRowId: number,
  syncType: 'manual' | 'scheduled' | 'webhook' | 'oauth' = 'manual'
): Promise<AccountSyncResult> {
  const account = db.select().from(socialAccounts).where(eq(socialAccounts.id, accountRowId)).get();
  if (!account) {
    return {
      accountRowId,
      platform: 'facebook',
      accountId: '',
      accountName: 'Unknown',
      synced: 0,
      error: 'অ্যাকাউন্ট পাওয়া যায়নি।',
    };
  }

  if (syncingAccountIds.has(accountRowId)) {
    return {
      accountRowId: account.id,
      platform: account.platform as 'facebook' | 'tiktok',
      accountId: account.accountId,
      accountName: account.accountName || account.accountId,
      synced: 0,
      error: 'এই অ্যাকাউন্টের সিঙ্ক ইতিমধ্যে চলমান রয়েছে।',
    };
  }

  syncingAccountIds.add(accountRowId);
  try {
    if (account.platform === 'facebook') {
      return await syncFacebookAccount(account.id, syncType);
    }
    return await syncTikTokAccount(account.id, syncType);
  } finally {
    syncingAccountIds.delete(accountRowId);
  }
}

export async function syncAllSocialAccounts(
  platformFilter: 'all' | 'facebook' | 'tiktok' = 'all',
  syncType: 'manual' | 'scheduled' = 'manual'
): Promise<AccountSyncResult[]> {
  const conditions = [ne(socialAccounts.authStatus, 'disconnected')];
  if (platformFilter === 'facebook' || platformFilter === 'tiktok') {
    conditions.push(eq(socialAccounts.platform, platformFilter));
  }

  const accounts = db.select().from(socialAccounts).where(and(...conditions)).all();
  const results: AccountSyncResult[] = [];

  for (const acc of accounts) {
    try {
      const res = await syncSingleAccount(acc.id, syncType);
      results.push(res);
    } catch (err) {
      results.push({
        accountRowId: acc.id,
        platform: acc.platform as 'facebook' | 'tiktok',
        accountId: acc.accountId,
        accountName: acc.accountName || acc.accountId,
        synced: 0,
        error: err instanceof Error ? err.message : 'Unexpected sync failure',
      });
    }
  }

  return results;
}

let workerStarted = false;

export function startSocialSyncWorker() {
  if (workerStarted) return;
  workerStarted = true;

  const timer = setInterval(async () => {
    try {
      const accounts = db
        .select()
        .from(socialAccounts)
        .where(
          and(
            eq(socialAccounts.autoSyncEnabled, 1),
            ne(socialAccounts.authStatus, 'disconnected')
          )
        )
        .all();

      const nowMs = Date.now();
      for (const acc of accounts) {
        const intervalMs = Math.max(5, acc.syncIntervalMinutes || 30) * 60 * 1000;
        const lastMs = acc.lastSyncedAt ? Date.parse(acc.lastSyncedAt) : 0;
        if (lastMs > 0 && nowMs - lastMs < intervalMs) continue;

        try {
          await syncSingleAccount(acc.id, 'scheduled');
        } catch (err) {
          console.error(`Scheduled sync failed for ${acc.platform} account ${acc.id}:`, err);
        }
      }
    } catch (err) {
      console.error('Background social sync loop error:', err);
    }
  }, 60 * 1000);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
