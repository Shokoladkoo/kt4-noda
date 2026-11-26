const {
  signAccessToken, verifyAccessToken, signRefreshToken,
} = require('../src/utils/jwt');

describe('JWT utils (unit)', () => {
  const user = { id: 5, role: 'ADMIN', password: 'must-not-be-in-token' };

  test('access token содержит sub и role и не содержит пароль', () => {
    const payload = verifyAccessToken(signAccessToken(user));
    expect(payload.sub).toBe(5);
    expect(payload.role).toBe('ADMIN');
    expect(JSON.stringify(payload)).not.toContain('password');
  });

  test('неверный токен отклоняется', () => {
    expect(() => verifyAccessToken('garbage.token.value')).toThrow();
  });

  test('refresh token нельзя использовать как access token', () => {
    expect(() => verifyAccessToken(signRefreshToken(user))).toThrow();
  });
});
