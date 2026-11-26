# kt04: аутентификация, RBAC, безопасность, тесты (Express + Prisma + SQLite)
1. npm install
2. npx prisma generate
3. npx prisma migrate dev --name init
4. npm run dev        (сервер: src/server.js, приложение: src/app.js)
5. npm test           (Jest + Supertest, тестовая БД test.db создаётся сама)

Маршруты: POST /auth/register|login|refresh|logout, GET /auth/me,
/api/users, /api/posts, PATCH /admin/users/:id/role (только ADMIN).
