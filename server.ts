import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { env } from './server/config/env.ts';
import { createApp } from './server/app.ts';
import { apiErrorHandler } from './server/middleware/security.ts';

async function startServer() {
  const app = createApp();

  if (!env.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        dotfiles: 'deny',
        maxAge: '1h',
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(apiErrorHandler);

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[LARACELL] Server running on port ${env.port} (${env.nodeEnv})`);
  });
}

startServer().catch(err => {
  console.error('[LARACELL] Fatal startup error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
