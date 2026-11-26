const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');
const { authenticate, authorize } = require('./middleware/auth');

const app = express();

app.use(helmet()); // X-Frame-Options, X-Content-Type-Options и др.
app.use(express.json({ limit: '10kb' })); // лимит размера тела
app.use(cookieParser());

// не более 10 запросов логина за 15 минут
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много попыток входа, попробуйте позже' },
});
app.post('/auth/login', loginLimiter);

app.use('/auth', require('./routes/auth'));
app.use('/api/users', authenticate, require('./routes/users'));
app.use('/api/posts', authenticate, require('./routes/posts'));
app.use(
  ['/admin/users', '/api/admin/users'],
  authenticate,
  authorize('ADMIN'),
  require('./routes/admin'),
);

app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
app.use(errorHandler);

module.exports = app;
