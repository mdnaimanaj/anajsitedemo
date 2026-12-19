import crypto from 'node:crypto';
import type { CookieOptions, Request } from 'express';

export type OAuthProvider = 'facebook' | 'tiktok';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

interface PendingStateEntry {
  provider: OAuthProvider;
  nonceHash: string;
  codeVerifier: string;
  adminUsername: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __socialOAuthPendingStates?: Map<string, PendingStateEntry>;
};

const pendingStates = (globalStore.__socialOAuthPendingStates ??= new Map());

export const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';
export const TIKTOK_STATE_COOKIE_NAME = OAUTH_STATE_COOKIE_NAME;

export const OAUTH_STATE_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/auth',
};

function stripTrailingSlashes(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function getAppBaseUrl(): string {
  const raw = process.env['APP_BASE_URL'] || process.env['APP_URL'] || 'http://localhost:3000';
  return stripTrailingSlashes(raw);
}

export function getAppUrl(): string {
  return getAppBaseUrl();
}

export function getRedirectUri(callbackPath = '/auth/tiktok/callback'): string {
  return `${getAppBaseUrl()}${callbackPath}`;
}

export function getMetaRedirectUri(): string {
  const explicit = (process.env['META_REDIRECT_URI'] || '').trim();
  return explicit ? stripTrailingSlashes(explicit) : `${getAppBaseUrl()}/auth/facebook/callback`;
}

export function getTikTokRedirectUri(): string {
  const explicit = (process.env['TIKTOK_REDIRECT_URI'] || '').trim();
  return explicit ? stripTrailingSlashes(explicit) : `${getAppBaseUrl()}/auth/tiktok/callback`;
}

export function getMetaWebhookCallbackUrl(): string {
  const explicit = (process.env['META_WEBHOOK_CALLBACK_URL'] || '').trim();
  return explicit ? stripTrailingSlashes(explicit) : `${getAppBaseUrl()}/api/webhooks/facebook`;
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

export function validateRedirectUriConfig(uriString: string): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(uriString);
    const isProd = process.env['NODE_ENV'] === 'production';
    if (isProd && !isLoopbackHost(parsed.hostname) && parsed.protocol !== 'https:') {
      return { valid: false, reason: 'প্রোডাকশনে OAuth Redirect URI অবশ্যই HTTPS হতে হবে।' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, reason: 'অবৈধ OAuth Redirect URI প্রোটোকল।' };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'অবৈধ OAuth Redirect URI ফরম্যাট।' };
  }
}

export function getStateCookieOptions(req: Request, redirectUri?: string): CookieOptions {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const isHttps =
    req.secure ||
    forwardedProto === 'https' ||
    Boolean(redirectUri && redirectUri.startsWith('https://')) ||
    getAppBaseUrl().startsWith('https://');

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/auth',
  };
}

/**
 * Validates that an incoming OAuth callback arrived on an expected domain when forwarded-host
 * headers are provided by a reverse proxy (e.g. Coolify Traefik/Caddy), while allowing
 * Nginx localhost proxy forwarding and loopback tests.
 */
export function validateOAuthCallbackRequest(
  req: Request,
  expectedRedirectUri: string
): { valid: boolean; reason?: string } {
  let expectedUrl: URL;
  try {
    expectedUrl = new URL(expectedRedirectUri);
  } catch {
    return { valid: false, reason: 'Configured OAuth redirect URI is invalid' };
  }

  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(forwardedHostRaw)
    ? forwardedHostRaw[0]
    : typeof forwardedHostRaw === 'string'
      ? forwardedHostRaw.split(',')[0]?.trim()
      : '';

  const candidateHost = (forwardedHost || req.get('host') || '').trim().toLowerCase();
  const candidateHostname = candidateHost.split(':')[0] || '';
  const expectedHostname = expectedUrl.hostname.toLowerCase();

  // Only reject if a non-loopback proxy host header explicitly disagrees with expected domain
  if (
    forwardedHost &&
    candidateHostname &&
    !isLoopbackHost(candidateHostname) &&
    !isLoopbackHost(expectedHostname) &&
    candidateHostname !== expectedHostname
  ) {
    return {
      valid: false,
      reason: `Callback host mismatch (${candidateHostname} !== ${expectedHostname})`,
    };
  }

  return { valid: true };
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createSocialOAuthState(
  provider: OAuthProvider,
  adminUsername = 'admin'
): {
  state: string;
  nonce: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = toBase64Url(crypto.randomBytes(48));
  const codeChallenge = toBase64Url(crypto.createHash('sha256').update(codeVerifier).digest());

  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    adminUsername,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeVerifier, codeChallenge };
}

export function consumeSocialOAuthState(
  provider: OAuthProvider,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; codeVerifier?: string; adminUsername?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.provider !== provider || entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { valid: false };
  }

  return {
    valid: true,
    codeVerifier: entry.codeVerifier,
    adminUsername: entry.adminUsername,
  };
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
  provider: OAuthProvider = 'tiktok'
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : { type: 'OAUTH_AUTH_ERROR', provider, error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const label = provider === 'facebook' ? 'Facebook Page' : 'TikTok';
  const statusText = success
    ? `${label} connection successful. This window will close automatically.`
    : `${label} connection failed. You can close this window and try again.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>${label} OAuth Callback</title></head>
  <body style="font-family:system-ui,sans-serif;padding:24px;background:#F4EFE7;color:#171A18;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/admin';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
