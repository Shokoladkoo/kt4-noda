const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { publicUserSelect } = require('../utils/select');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');

const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  name: Joi.string().min(1).required(),
  password: Joi.string().min(6).max(72).required(),
});
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, name, password } = req.body;
    const hash = await bcrypt.hash(password, 10); // $2a$10$...
    const user = await prisma.user.create({
      data: { email, name, password: hash }, // роль всегда USER
      select: publicUserSelect,
    });
    res.status(201).json(user);
  } catch (e) { next(e); }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    const ok = user && (await bcrypt.compare(req.body.password, user.password));
    if (!ok) return res.status(401).json({ error: 'Неверный email или пароль' });

    res.cookie('refreshToken', signRefreshToken(user), cookieOptions());
    res.json({ accessToken: signAccessToken(user) });
  } catch (e) { next(e); }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies && req.cookies.refreshToken;
    if (!token) return res.status(401).json({ error: 'Refresh token отсутствует' });
    let payload;
    try { payload = verifyRefreshToken(token); }
    catch { return res.status(401).json({ error: 'Недействительный refresh token' }); }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: 'Пользователь не найден' });

    res.cookie('refreshToken', signRefreshToken(user), cookieOptions());
    res.json({ accessToken: signAccessToken(user) });
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => {
  res.clearCookie('refreshToken', { path: '/auth' });
  res.status(204).send();
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: publicUserSelect,
    });
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json(user);
  } catch (e) { next(e); }
});

module.exports = router;
