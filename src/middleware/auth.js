const { verifyAccessToken } = require('../utils/jwt');

// 401, если нет или неверный access token
const authenticate = (req, res, next) => {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    res.status(401).json({ error: 'Недействительный или просроченный токен' });
  }
};

// 403, если роль не подходит
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Недостаточно прав' });
  }
  next();
};

module.exports = { authenticate, authorize };
