const router = require('express').Router();
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { authorize } = require('../middleware/auth');
const { publicUserSelect } = require('../utils/select');

const idParam = Joi.object({ id: Joi.number().integer().positive().required() });
const listQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
});
const createSchema = Joi.object({
  email: Joi.string().email().required(),
  name: Joi.string().min(1).required(),
  password: Joi.string().min(6).max(72).required(),
});
const updateSchema = Joi.object({
  email: Joi.string().email(),
  name: Joi.string().min(1),
}).min(1);

const staff = authorize('MODERATOR', 'ADMIN');
const adminOnly = authorize('ADMIN');

// GET /api/users — USER запрещено (403)
router.get('/', staff, validate(listQuery, 'query'), async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const [data, total] = await prisma.$transaction([
      prisma.user.findMany({
        select: publicUserSelect, skip: (page - 1) * limit, take: limit, orderBy: { id: 'asc' },
      }),
      prisma.user.count(),
    ]);
    res.json({ data, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (e) { next(e); }
});

router.get('/:id', staff, validate(idParam, 'params'), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { ...publicUserSelect, posts: { orderBy: { createdAt: 'desc' } } },
    });
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json(user);
  } catch (e) { next(e); }
});

router.post('/', adminOnly, validate(createSchema), async (req, res, next) => {
  try {
    const { email, name, password } = req.body;
    const user = await prisma.user.create({
      data: { email, name, password: await bcrypt.hash(password, 10) },
      select: publicUserSelect,
    });
    res.status(201).json(user);
  } catch (e) { next(e); }
});

router.patch('/:id', adminOnly, validate(idParam, 'params'), validate(updateSchema), async (req, res, next) => {
  try {
    res.json(await prisma.user.update({
      where: { id: req.params.id }, data: req.body, select: publicUserSelect,
    }));
  } catch (e) { next(e); }
});

router.delete('/:id', adminOnly, validate(idParam, 'params'), async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (e) { next(e); }
});

module.exports = router;
