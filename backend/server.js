require('dotenv').config({ path: require('path').join(__dirname, '.env'), quiet: true });
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const db = require('./db');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-')) {
  console.error('Set JWT_SECRET (32+ random characters) in backend/.env');
  process.exit(1);
}

const app = express();
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim());

// Security headers. Images must be loadable by the React app on another port.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
// Browser origin policy: only the React app may call this API from a browser.
app.use(cors({ origin: origins, exposedHeaders: ['X-Refresh-Token'] }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); });

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { index: false, dotfiles: 'deny' }));

app.use('/api', apiLimiter);
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/compatibility', require('./routes/compatibilityRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api', require('./routes/catalogRoutes'));
app.use('/api', require('./routes/userRoutes'));

app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT || 5000);
db.query('SELECT 1')
  .then(() => app.listen(port, () => console.log(`MotoSync API running on http://localhost:${port}`)))
  .catch((err) => {
    console.error('Cannot connect to PostgreSQL. Check backend/.env —', err.message);
    process.exit(1);
  });
