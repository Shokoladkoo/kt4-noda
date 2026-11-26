const router = require('express').Router();
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');

const idParam = Joi.object({ id: Joi.number().integer().positive().required() });
const listQuery = Joi.object({
  search: Joi.string().allow(''),
  published: Joi.boolean(),
  authorId: Joi.number().integer().positive(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
});
const createSchema = Joi.object({
  title: Joi.string().min(1).required(),
  content: Joi.string().allow('', null),
  published: Joi.boolean(),
  authorId: Joi.number().integer(),
  tags: Joi.array().items(Joi.string().min(1)).default([]),
});
const updateSchema = Joi.object({
  title: Joi.string().min(1),
  content: Joi.string().allow('', null),
  published: Joi.boolean(),
  authorId: Joi.number().integer(),
  tags: Joi.array().items(Joi.string().min(1)),
}).min(1);

const include = {
  author: { select: { id: true, name: true, email: true } },
  tags: true,
};
const connectTags = (tags) => tags.map((name) => ({ where: { name }, create: { name } }));

// ownership: USER меняет/удаляет только свои посты, MODERATOR и ADMIN — любые
const checkOwnership = async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post) return res.status(404).json({ error: 'Пост не найден' });
    if (req.user.role === 'USER' && post.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Можно изменять только свои посты' });
    }
    next();
  } catch (e) { next(e); }
};

router.get('/', validate(listQuery, 'query'), async (req, res, next) => {
  try {
    const { search, published, authorId, page, limit } = req.query;
    const where = {};
    if (search) where.title = { contains: search };
    if (published !== undefined) where.published = published;
    if (authorId) where.authorId = authorId;
    const [data, total] = await prisma.$transaction([
      prisma.post.findMany({
        where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      }),
      prisma.post.count({ where }),
    ]);
    res.json({ data, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (e) { next(e); }
});

router.get('/:id', validate(idParam, 'params'), async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id }, include });
    if (!post) return res.status(404).json({ error: 'Пост не найден' });
    res.json(post);
  } catch (e) { next(e); }
});

router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const { title, content, published, tags } = req.body;
    // USER создаёт посты только от своего имени
    const authorId = req.user.role === 'USER' ? req.user.id : (req.body.authorId ?? req.user.id);
    const author = await prisma.user.findUnique({ where: { id: authorId } });
    if (!author) return res.status(404).json({ error: 'Автор не найден' });
    const post = await prisma.post.create({
      data: {
        title, content, published,
        author: { connect: { id: authorId } },
        tags: { connectOrCreate: connectTags(tags) },
      },
      include,
    });
    res.status(201).json(post);
  } catch (e) { next(e); }
});

router.patch('/:id', validate(idParam, 'params'), validate(updateSchema), checkOwnership, async (req, res, next) => {
  try {
    const { authorId, tags, ...rest } = req.body;
    const data = { ...rest };
    if (authorId !== undefined && req.user.role !== 'USER') data.author = { connect: { id: authorId } };
    if (tags) data.tags = { set: [], connectOrCreate: connectTags(tags) };
    res.json(await prisma.post.update({ where: { id: req.params.id }, data, include }));
  } catch (e) { next(e); }
});

router.delete('/:id', validate(idParam, 'params'), checkOwnership, async (req, res, next) => {
  try {
    await prisma.post.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (e) { next(e); }
});

module.exports = router;
