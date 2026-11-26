require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

module.exports = {
  port: process.env.PORT || 3000,
  accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret',
  prisma: new PrismaClient(),
};
