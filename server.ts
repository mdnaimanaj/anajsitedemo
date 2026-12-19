import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express, { type Request } from 'express';
import cookieParser from 'cookie-parser';
import { initDatabase, PRODUCT_UPLOAD_DIR } from './src/db/index.ts';
import { startScheduledBackups } from './src/db/backup.ts';
import { createApiRouter } from './src/server/routes.ts';
import {
  OAUTH_STATE_COOKIE_NAME,
  consumeSocialOAuthState,
  getMetaRedirectUri,
  getStateCookieOptions,
  getTikTokRedirectUri,
  renderOAuthCallbackHtml,
  validateOAuthCallbackRequest,
} from './src/server/oauthHelpers.ts';
import {
  exchangeFacebookOAuthCode,
  exchangeTikTokOAuthCode,
  startSocialSyncWorker,
} from './src/server/socialSync.ts';

function getCallbackPathPatterns(defaultPath: string, configuredUri: string): string[] {
  const paths = new Set<string>([defaultPath, `${defaultPath}/`]);
  try {
    const pathname = new URL(configuredUri).pathname.replace(/\/+$/, '');
    if (pathname && pathname.startsWith('/')) {
      paths.add(pathname);
      paths.add(`${pathname}/`);
    }
  } catch {
    // Ignore invalid configured URI
  }
  return Array.from(paths);
}

async function startServer() {
  initDatabase();
  startScheduledBackups();
  startSocialSyncWorker();

  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Serve only uploaded product images publicly (never CVs or SQLite DB files)
  app.use('/uploads/products', express.static(PRODUCT_UPLOAD_DIR, { maxAge: '7d' }));

  const metaCallbackPatterns = getCallbackPathPatterns('/auth/facebook/callback', getMetaRedirectUri());
  const tiktokCallbackPatterns = getCallbackPathPatterns('/auth/tiktok/callback', getTikTokRedirectUri());

  // Meta / Facebook Page OAuth Callback (both with and without trailing slash)
  app.get(metaCallbackPatterns, async (req, res) => {
    const redirectUri = getMetaRedirectUri();
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_message'] === 'string'
        ? req.query['error_message']
        : typeof req.query['error_description'] === 'string'
          ? req.query['error_description']
          : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[OAUTH_STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, getStateCookieOptions(req, redirectUri));

    const domainCheck = validateOAuthCallbackRequest(req, redirectUri);
    if (!domainCheck.valid) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, domainCheck.reason || 'Callback domain mismatch', 'facebook'));
      return;
    }

    const stateCheck = consumeSocialOAuthState('facebook', state, stateNonce);
    if (error || !code || !stateCheck.valid) {
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            errorDesc || error || 'Invalid or expired Facebook OAuth state',
            'facebook'
          )
        );
      return;
    }

    try {
      await exchangeFacebookOAuthCode(code, redirectUri);
      res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'facebook'));
    } catch (err) {
      console.error('Facebook OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            err instanceof Error ? err.message : 'Facebook Page authorization failed',
            'facebook'
          )
        );
    }
  });

  // TikTok OAuth Callback (both with and without trailing slash)
  app.get(tiktokCallbackPatterns, async (req, res) => {
    const redirectUri = getTikTokRedirectUri();
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[OAUTH_STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, getStateCookieOptions(req, redirectUri));

    const domainCheck = validateOAuthCallbackRequest(req, redirectUri);
    if (!domainCheck.valid) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, domainCheck.reason || 'Callback domain mismatch', 'tiktok'));
      return;
    }

    const stateCheck = consumeSocialOAuthState('tiktok', state, stateNonce);
    if (error || !code || !stateCheck.valid || !stateCheck.codeVerifier) {
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            errorDesc || error || 'Invalid or expired TikTok OAuth state',
            'tiktok'
          )
        );
      return;
    }

    try {
      await exchangeTikTokOAuthCode(code, stateCheck.codeVerifier, redirectUri);
      res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'tiktok'));
    } catch (err) {
      console.error('TikTok OAuth callback error:', err);
      // Never return 502/503/504 (AI Studio proxy intercepts them with warmup.html)
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            err instanceof Error ? err.message : 'TikTok token exchange failed',
            'tiktok'
          )
        );
    }
  });

  // REST API routes
  app.use('/api', createApiRouter());

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
