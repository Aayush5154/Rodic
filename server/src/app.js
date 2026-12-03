const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const apiRoutes = require('./routes');
const notFound = require('./middleware/not-found');
const errorHandler = require('./middleware/error-handler');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRoutes);

// Single-service deployment (for example Render): Express also serves the
// built SPA, so the browser uses one origin and no CORS setup is required.
const clientDist = path.resolve(
  process.env.CLIENT_DIST || path.join(__dirname, '..', 'public'),
);

if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
