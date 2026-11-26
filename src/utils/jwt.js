const jwt = require('jsonwebtoken');
const { accessSecret, refreshSecret } = require('../config');

const signAccessToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, accessSecret, { expiresIn: '15m' });
const signRefreshToken = (user) =>
  jwt.sign({ sub: user.id }, refreshSecret, { expiresIn: '7d' });
const verifyAccessToken = (token) => jwt.verify(token, accessSecret);
const verifyRefreshToken = (token) => jwt.verify(token, refreshSecret);

module.exports = { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken };
