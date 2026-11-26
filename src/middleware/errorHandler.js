module.exports = (err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Тело запроса слишком большое (макс. 10kb)' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON' });
  }
  if (err.code === 'P2002') return res.status(409).json({ error: 'Уникальное поле уже занято' });
  if (err.code === 'P2025') return res.status(404).json({ error: 'Запись не найдена' });
  if (err.code === 'P2003') return res.status(400).json({ error: 'Нарушена связь между записями' });

  console.error(err);
  const body = { error: 'Internal server error' };
  if (process.env.NODE_ENV !== 'production') body.stack = err.stack; // в production stack скрыт
  res.status(500).json(body);
};
