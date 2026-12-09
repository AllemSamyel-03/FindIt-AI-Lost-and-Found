const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

const config = require('./src/config/env');
const { runMigrations } = require('./database/migrations/init');
const { seedDatabase } = require('./database/seed/seed');
const { errorHandler, AppError } = require('./src/utils/errors');

const authRoutes = require('./src/routes/authRoutes');
const lostItemRoutes = require('./src/routes/lostItemRoutes');
const foundItemRoutes = require('./src/routes/foundItemRoutes');
const matchRoutes = require('./src/routes/matchRoutes');
const verificationRoutes = require('./src/routes/verificationRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const recoveryRoutes = require('./src/routes/recoveryRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const aiRoutes = require('./src/routes/aiRoutes');
const adminRoutes = require('./src/routes/adminRoutes');

// Ensure SQLite schema and initial seed data exist
runMigrations();
seedDatabase({ force: false });

if (!fs.existsSync(config.uploadsDir)) {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = new Set([
  config.clientOrigin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin)) {
        return cb(null, true);
      }
      return cb(new AppError('CORS origin not allowed.', 403));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Controlled static route for uploaded images (never executes scripts, denies dotfiles)
app.use(
  '/uploads',
  express.static(config.uploadsDir, {
    dotfiles: 'deny',
    index: false,
    maxAge: '1d',
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'FindIt AI Backend',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/lost-items', lostItemRoutes);
app.use('/api/found-items', foundItemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api/*', (req, _res, next) => {
  next(new AppError(`API route not found: ${req.originalUrl}`, 404));
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`FindIt AI API running on http://localhost:${config.port}`);
  });
}

module.exports = app;
