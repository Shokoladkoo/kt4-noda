const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config');

const u1 = { email: 'u1@test.com', name: 'User One', password: 'secret123' };
const u2 = { email: 'u2@test.com', name: 'User Two', password: 'secret123' };
const adm = { email: 'adm@test.com', name: 'Admin', password: 'secret123' };

let token1, token2, tokenAdm, cookies, postId, u2Id;

beforeAll(async () => {
  await prisma.post.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.user.deleteMany();
});
afterAll(async () => { await prisma.$disconnect(); });

const login = (u) => request(app).post('/auth/login').send({ email: u.email, password: u.password });

describe('Регистрация', () => {
  test('успешная регистрация: 201, без пароля, в БД bcrypt-хеш', async () => {
    const res = await request(app).post('/auth/register').send(u1);
    expect(res.status).toBe(201);
    expect(res.body.email).toBe(u1.email);
    expect(res.body.password).toBeUndefined();
    const db = await prisma.user.findUnique({ where: { email: u1.email } });
    expect(db.password).toMatch(/^\$2[aby]\$10\$/);
  });

  test('дублирующийся email: 409', async () => {
    const res = await request(app).post('/auth/register').send(u1);
    expect(res.status).toBe(409);
  });
});

describe('Логин и токены', () => {
  test('успешный логин: access token + httpOnly refresh cookie', async () => {
    const res = await login(u1);
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
    cookies = res.headers['set-cookie'];
    expect(cookies.join(';')).toMatch(/refreshToken=/);
    expect(cookies.join(';')).toMatch(/HttpOnly/i);
    token1 = res.body.accessToken;
  });

  test('неверный пароль: 401', async () => {
    const res = await request(app).post('/auth/login').send({ email: u1.email, password: 'wrong-pass' });
    expect(res.status).toBe(401);
  });

  test('refresh по cookie выдаёт новый access token', async () => {
    const res = await request(app).post('/auth/refresh').set('Cookie', cookies);
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
  });
});

describe('Защищённый маршрут', () => {
  test('GET /auth/me с токеном: 200', async () => {
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${token1}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(u1.email);
    expect(res.body.password).toBeUndefined();
  });

  test('GET /auth/me без токена: 401', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('RBAC', () => {
  beforeAll(async () => {
    const r2 = await request(app).post('/auth/register').send(u2);
    u2Id = r2.body.id;
    await request(app).post('/auth/register').send(adm);
    await prisma.user.update({ where: { email: adm.email }, data: { role: 'ADMIN' } });
    token2 = (await login(u2)).body.accessToken;
    tokenAdm = (await login(adm)).body.accessToken;
  });

  test('другой пользователь не может удалить чужой пост: 403', async () => {
    const created = await request(app).post('/api/posts')
      .set('Authorization', `Bearer ${token1}`).send({ title: 'Post of u1', tags: ['a'] });
    expect(created.status).toBe(201);
    postId = created.body.id;

    const res = await request(app).delete(`/api/posts/${postId}`).set('Authorization', `Bearer ${token2}`);
    expect(res.status).toBe(403);
  });

  test('владелец удаляет свой пост: 204', async () => {
    const res = await request(app).delete(`/api/posts/${postId}`).set('Authorization', `Bearer ${token1}`);
    expect(res.status).toBe(204);
  });

  test('USER не может смотреть список пользователей: 403, ADMIN может: 200', async () => {
    const forbidden = await request(app).get('/api/users').set('Authorization', `Bearer ${token1}`);
    expect(forbidden.status).toBe(403);
    const ok = await request(app).get('/api/users').set('Authorization', `Bearer ${tokenAdm}`);
    expect(ok.status).toBe(200);
    expect(JSON.stringify(ok.body)).not.toContain('password');
  });

  test('смена роли: USER получает 403, ADMIN — 200', async () => {
    const forbidden = await request(app).patch(`/admin/users/${u2Id}/role`)
      .set('Authorization', `Bearer ${token1}`).send({ role: 'ADMIN' });
    expect(forbidden.status).toBe(403);
    const ok = await request(app).patch(`/admin/users/${u2Id}/role`)
      .set('Authorization', `Bearer ${tokenAdm}`).send({ role: 'MODERATOR' });
    expect(ok.status).toBe(200);
    expect(ok.body.role).toBe('MODERATOR');
  });
});

describe('Безопасность', () => {
  test('helmet: заголовки X-Frame-Options и X-Content-Type-Options', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('тело запроса больше 10kb: 413', async () => {
    const res = await request(app).post('/auth/register')
      .send({ email: 'big@test.com', name: 'x'.repeat(20000), password: 'secret123' });
    expect(res.status).toBe(413);
  });

  // должен идти последним: исчерпывает лимит логина
  test('rate limit на /auth/login: после 10 запросов — 429', async () => {
    const statuses = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post('/auth/login').send({ email: u1.email, password: 'bad-pass' });
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
  });
});
