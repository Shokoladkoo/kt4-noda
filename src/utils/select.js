// поля пользователя, безопасные для ответа (без password)
module.exports = {
  publicUserSelect: { id: true, email: true, name: true, role: true, createdAt: true },
};
