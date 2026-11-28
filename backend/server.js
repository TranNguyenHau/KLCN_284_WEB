import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

// Default: only loopback proxies (the Vite dev server) may set X-Forwarded-For; req.ip is relayed to Flask for rate
// limiting. Hosted deployments set TRUST_PROXY=1 so the platform's reverse proxy is trusted (and only it).
app.set('trust proxy', config.trustProxy);
app.use(cors({
  origin: config.corsOrigins, // exact origins, never "*" (credentials are enabled)
  credentials: true,
  allowedHeaders: ['Content-Type', 'X-Requested-With'],
}));
app.use(express.json({ limit: '256kb' }));
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`));
  next();
});

app.use('/api', routes);

// Optional: serve the built SPA (frontend/dist) with an index.html fallback for client-side routes.
// Unknown /api/* paths still fall through to the JSON notFound handler below.
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist');
const distExists = fs.existsSync(path.join(distDir, 'index.html'));
const serveFrontend = config.serveFrontend === 'true' || (config.serveFrontend !== 'false' && distExists);
if (serveFrontend) {
  if (!distExists) console.warn(`SERVE_FRONTEND=true but ${distDir}/index.html is missing; run "npm run build" in frontend/`);
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  // Only extension-less paths are SPA routes; missing files (/assets/x.js, /favicon.ico) must stay 404.
  app.get(/^\/(?!api(\/|$)|assets\/)[^.]*$/, (req, res, next) => {
    if (!distExists) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`API gateway listening on http://localhost:${config.port}`);
  console.log(`ML service: ${config.mlServiceUrl}`);
});
