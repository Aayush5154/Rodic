const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const apiRoutes = require('./routes');
const notFound = require('./middleware/not-found');
const errorHandler = require('./middleware/error-handler');
const { corsOrigins } = require('./config/env');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// The frontend is deployed separately (Vercel), so the browser calls this API
// cross-origin. Requests carry a Bearer token, not cookies.
function isAllowedOrigin(origin) {
  if (corsOrigins.length === 0) return true;
  if (corsOrigins.includes(origin)) return true;

  return corsOrigins.some((allowed) => {
    try {
      const { hostname } = new URL(allowed);
      if (!hostname.startsWith('*.')) return false;
      const originHost = new URL(origin).hostname;
      return originHost === hostname.slice(2) || originHost.endsWith(hostname.slice(1));
    } catch {
      return false;
    }
  });
}

app.use(
  cors({
    origin(origin, callback) {
      // No Origin header: server-to-server calls, curl and health checks.
      if (!origin) return callback(null, true);
      return callback(null, isAllowedOrigin(origin));
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    maxAge: 600,
  }),
);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
