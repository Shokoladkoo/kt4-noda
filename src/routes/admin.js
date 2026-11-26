const router = require('express').Router();
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { publicUserSelect } = require('../utils/select');

const idParam = Joi.object({ id: Joi.number().integer().positive().required() });
const roleSchema = Joi.object({ role: Joi.string().valid('USER', 'MODERATOR', 'ADMIN').required() });

// PATCH /admin/users/:id/role — только ADMIN (проверяется в app.js)
router.patch('/:id/role', validate(idParam, 'params'), validate(roleSchema), async (req, res, next) => {
  try {
    res.json(await prisma.user.update({
      where: { id: req.params.id }, data: { role: req.body.role }, select: publicUserSelect,
    }));
  } catch (e) { next(e); }
});

module.exports = router;
