# Oracle VPS + Coolify Production Deployment, OAuth & Migration Guide

This guide prepares the **Integrated Grocery & Wholesale + Multi-Account Social Video** application for production deployment on an **Oracle VPS** managed by **Coolify**.

> **Important:** Do **not** use Google AI Studio development or preview URLs (`ais-dev-*` / `ais-pre-*`) in production Meta or TikTok dashboards. Always set `APP_BASE_URL` (and any explicit callback overrides) to your real HTTPS production domain.

---

## 1. Coolify / Oracle VPS Setup & HTTPS

1. **Create Resource in Coolify**:
   - Push the repository to GitHub/GitLab and add a **Dockerfile** or **Docker Compose** resource in Coolify.
   - Ensure port `3000` is exposed internally (`PORT=3000`).
2. **Assign Production Domain & Enable HTTPS**:
   - Set your production domain in Coolify (e.g., `https://yourdomain.com`) with **Let's Encrypt SSL** enabled and **Force HTTPS** turned on.
   - Coolify's reverse proxy (Traefik / Caddy) terminates TLS and forwards `X-Forwarded-Proto: https` and `X-Forwarded-Host: yourdomain.com`.
   - Express is configured with `app.set('trust proxy', 1)` so `Secure; HttpOnly; SameSite=None` OAuth state cookies work reliably behind the Coolify reverse proxy, and callbacks reject unexpected proxy host headers.
3. **Mount Persistent Volume at `/app/data` (CRITICAL)**:
   - In Coolify under **Storages / Persistent Volumes**, mount a persistent volume to `/app/data`:
     - **Source (Host)**: `/data/sundarban-trade` (or a Coolify-managed named volume)
     - **Destination (Container)**: `/app/data`
   - Ensure `DATA_DIR=/app/data` is set in Environment Variables.
   - This preserves:
     - `app.db` (+ `-wal` and `-shm` files)
     - `backups/` (automatic daily SQLite snapshots)
     - `uploads/products/` and `uploads/cvs/`
     - `.token_key` (fallback installation key if `TOKEN_ENCRYPTION_KEY` is not provided)

---

## 2. Production Environment Variables

Configure these in **Coolify -> Environment Variables** (or `.env` for Docker Compose). Legacy single-page variables (`META_PAGE_ID`, `META_PAGE_ACCESS_TOKEN`) are **not required** for multi-account OAuth and are not used.

| Variable | Required? | Purpose | Example Format | Where to Obtain |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | **Required** | Enables production static serving & strict HTTPS OAuth redirect validation | `production` | Set directly (`Dockerfile` defaults to `production`) |
| `PORT` | **Required** | HTTP port the Express server listens on inside container | `3000` | Set to `3000` (matches `Dockerfile` & healthcheck) |
| `DATA_DIR` | **Required** | Directory for SQLite DB, backups, and uploaded media | `/app/data` | Set to `/app/data` matching Coolify volume mount |
| `APP_BASE_URL` | **Required** | Primary public production origin (no trailing slash); auto-builds all OAuth & webhook callback URLs | `https://yourdomain.com` | Your custom HTTPS domain configured in Coolify |
| `APP_URL` | Optional | Fallback base URL used in preview/dev environments when `APP_BASE_URL` is unset | `https://yourdomain.com` | Leave unset in production if `APP_BASE_URL` is set |
| `META_REDIRECT_URI` | Optional | Explicit Facebook OAuth callback URL override (defaults to `${APP_BASE_URL}/auth/facebook/callback`) | `https://yourdomain.com/auth/facebook/callback` | Construct from your production domain |
| `TIKTOK_REDIRECT_URI` | Optional | Explicit TikTok OAuth callback URL override (defaults to `${APP_BASE_URL}/auth/tiktok/callback`) | `https://yourdomain.com/auth/tiktok/callback` | Construct from your production domain |
| `META_WEBHOOK_CALLBACK_URL` | Optional | Explicit Facebook Webhook callback URL displayed in Admin (defaults to `${APP_BASE_URL}/api/webhooks/facebook`) | `https://yourdomain.com/api/webhooks/facebook` | Construct from your production domain |
| `SESSION_SECRET` | **Required (Prod)** | Signs 12-hour Admin `Bearer` session tokens (keeps admins logged in across container restarts) | 64-char hex (`openssl rand -hex 32`) | Generate locally with `openssl rand -hex 32` |
| `TOKEN_ENCRYPTION_KEY` | **Strongly Recommended** | 32+ char secret key for AES-256-GCM encryption of stored Facebook & TikTok OAuth tokens in SQLite | 64-char hex (`openssl rand -hex 32`) | Generate locally with `openssl rand -hex 32` |
| `ADMIN_PASSCODE` | Optional | Overrides DB admin accounts with a single server-side passcode; leave blank to use `/admin` DB account setup | `<strong-passphrase>` | Choose a strong secret or leave blank |
| `META_APP_ID` | **Required (FB)** | Meta App ID used for Multi-Page Facebook Login OAuth | `123456789012345` | Meta for Developers -> App Settings -> Basic |
| `META_APP_SECRET` | **Required (FB)** | Meta App Secret for OAuth code exchange & `X-Hub-Signature-256` webhook HMAC verification | `a1b2c3d4...` | Meta for Developers -> App Settings -> Basic |
| `META_WEBHOOK_VERIFY_TOKEN` | **Required (FB Webhook)** | Shared verify token checked during Meta Webhook `GET` challenge handshake | 32+ char random string | Generate locally (`openssl rand -hex 24`) & paste into Meta Dashboard |
| `TIKTOK_CLIENT_KEY` | **Required (TikTok)** | TikTok app Client Key for Login Kit + Display API | `aw1234567890abcd` | TikTok for Developers -> App Details |
| `TIKTOK_CLIENT_SECRET` | **Required (TikTok)** | TikTok app Client Secret for token exchange, refresh & revocation | `9f8e7d6c...` | TikTok for Developers -> App Details |
| `GEMINI_API_KEY` | Optional | Not used by grocery/wholesale/social runtime features; only needed if adding AI features | *(leave empty)* | Google AI Studio (if applicable) |

---

## 3. Exact Production Callback & Webhook URLs

Replace `yourdomain.com` with your exact Coolify HTTPS domain (no trailing slash on `APP_BASE_URL`):

- **Facebook OAuth Redirect URI**:
  `https://yourdomain.com/auth/facebook/callback`
- **TikTok OAuth Redirect URI**:
  `https://yourdomain.com/auth/tiktok/callback`
- **Facebook Page Webhook Callback URL**:
  `https://yourdomain.com/api/webhooks/facebook`

You can verify the active computed URLs at any time inside `/admin` -> **সোশ্যাল ভিডিও** (they are read directly from `APP_BASE_URL` / explicit override environment variables).

---

## 4. Meta & TikTok Developer Dashboard Setup

### A. Meta (Facebook Multi-Page OAuth + Page Webhooks)
1. Open [Meta for Developers](https://developers.facebook.com/) and select your App (Business / Consumer app with **Facebook Login for Business** or **Facebook Login** and **Webhooks** products added).
2. Under **App Settings -> Basic**:
   - Add `yourdomain.com` to **App Domains**.
   - Set **Privacy Policy URL** and **Terms of Service URL** on `https://yourdomain.com`.
   - Copy **App ID** -> `META_APP_ID` and **App Secret** -> `META_APP_SECRET`.
3. Under **Facebook Login -> Settings -> Valid OAuth Redirect URIs**, add:
   - `https://yourdomain.com/auth/facebook/callback`
4. Configure required permissions (`pages_show_list`, `pages_read_engagement`):
   - In **Development Mode**, Page admins/testers added under **App Roles** can connect Pages for testing.
   - For general production use with any Facebook Page admin, switch the App to **Live Mode** after completing Business Verification / App Review for `pages_show_list` and `pages_read_engagement`.
5. Under **Webhooks**:
   - Choose object **Page** -> click **Subscribe to this object**.
   - **Callback URL**: `https://yourdomain.com/api/webhooks/facebook`
   - **Verify Token**: exact string set in `META_WEBHOOK_VERIFY_TOKEN`
   - Subscribe to fields: **`feed`** and **`videos`**.
   - Note: Whenever an admin connects a Facebook Page via OAuth, the server also automatically calls `POST /{page-id}/subscribed_apps?subscribed_fields=feed,videos`. When an admin disconnects a Page, the server calls `DELETE /{page-id}/subscribed_apps` for that Page only and clears its local tokens.

### B. TikTok (Multi-Account Login Kit + Display API)
1. Open [TikTok for Developers](https://developers.tiktok.com/) and select your app with **Login Kit** and **Display API** enabled.
2. Under **App Details -> Web / Login Kit -> Redirect URI**, register:
   - `https://yourdomain.com/auth/tiktok/callback`
3. Enable scopes:
   - `user.info.basic`
   - `video.list`
4. Note that TikTok Login Kit uses OAuth 2.0 with **PKCE (`S256`)** and random cryptographic `state` validation (single-use + HttpOnly state cookie).
5. Submit the TikTok app for **Production Review** with `Login Kit` + `Display API (video.list)` approved before connecting arbitrary public TikTok accounts outside sandbox test users.
6. Copy **Client Key** -> `TIKTOK_CLIENT_KEY` and **Client Secret** -> `TIKTOK_CLIENT_SECRET`.

---

## 5. Admin Authorization & Post-Deploy Steps

1. **Verify Health Endpoint**:
   - Confirm `https://yourdomain.com/api/health` returns `{"status":"ok","database":"connected"}`.
2. **Create / Log Into Admin Account**:
   - Open `https://yourdomain.com/admin`.
   - If `ADMIN_PASSCODE` is blank, complete the one-time first-run Admin account setup form (username + strong password, stored as salted `scrypt` hash in SQLite).
3. **Configure WhatsApp Order Routing**:
   - Go to `/admin` -> **সেটিংস ও হোয়াটসঅ্যাপ**, enter `grocery_whatsapp` and `wholesale_whatsapp` (with country code, e.g. `88017XXXXXXXX`), and save.
4. **Connect Multiple Facebook Pages & TikTok Accounts**:
   - Go to `/admin` -> **সোশ্যাল ভিডিও**.
   - Verify the displayed **Production Callback URLs** match `https://yourdomain.com/...` and that Meta & TikTok environment badges show configured.
   - Click **Facebook পেজ যুক্ত করুন** for each Facebook Page (multiple Pages are supported and managed independently).
   - Click **TikTok অ্যাকাউন্ট যুক্ত করুন** for each TikTok account.
   - Trigger **সিঙ্ক** per account or wait for the automatic scheduler; verify videos appear on the homepage feed under Facebook / TikTok / All tabs.

---

## 6. SQLite Backups, Restore & Future PostgreSQL Migration

### Automatic & Manual Backups
- **Automatic Backups**: On startup and every 24 hours, SQLite's online `.backup()` API writes snapshots to `/app/data/backups/` (keeping the latest 14 snapshots).
- **Manual Backup & Download**: Available in `/admin` -> Dashboard -> **এখনই ব্যাকআপ নিন**.

### Restoring from a Backup
1. Stop the application container in Coolify (or run `docker compose down`).
2. Save a copy of the current database and clear stale WAL/SHM files:
   ```bash
   cp /data/sundarban-trade/app.db /data/sundarban-trade/app.db.pre-restore
   rm -f /data/sundarban-trade/app.db-wal /data/sundarban-trade/app.db-shm
   ```
3. Restore the selected snapshot:
   ```bash
   cp /data/sundarban-trade/backups/app-backup-YYYY-MM-DD....db /data/sundarban-trade/app.db
   ```
4. Start the container again (`docker compose up -d` or Deploy in Coolify).

### Future PostgreSQL Migration
1. Install `pg` and `@types/pg`.
2. Convert `src/db/schema.ts` imports from `drizzle-orm/sqlite-core` to `drizzle-orm/pg-core`.
3. Update `src/db/index.ts` to connect `drizzle(pool, { schema })` using `DATABASE_URL`.
4. Migrate data via `pgloader sqlite:///app/data/app.db postgresql://user:pass@host:5432/dbname` and reset `id` sequences (`setval`).
