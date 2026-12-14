
/*
============================================================
SAATHI PRIYA — BRAIN CONFIGURATION
============================================================

उद्देश्य:
Server ki zaroori settings ko ek hi jagah manage karna.

Is file mein:
1. Server ka port
2. Environment ka naam
3. Authorized app addresses
4. JSON request size limit

महत्वपूर्ण:
Passwords aur API keys yahan hardcode nahi karne hain.
Private settings .env file mein rahengi.
============================================================
*/

// Normal application startup may load the local environment file. Isolated
// tests disable this loader before importing any application module.
require('./dotenv_loader').loadDotEnv();

// Server ka port
const PORT = Number(process.env.PORT) || 4000;
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT must be an integer from 1 to 65535.');

// Server kis environment mein chal raha hai
const NODE_ENV = process.env.NODE_ENV || 'development';

// Bind to loopback by default; production proxy deployments should use a private interface.
const HOST = process.env.HOST || '127.0.0.1';

// Browser se connect hone wale authorized apps
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

// JSON request ki maximum size
const JSON_LIMIT = '1mb';

// Reverse proxy trust is disabled by default. Configure only known proxy hops.
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isInteger(TRUST_PROXY_HOPS) || TRUST_PROXY_HOPS < 0 || TRUST_PROXY_HOPS > 2) {
  throw new Error('TRUST_PROXY_HOPS must be an integer from 0 to 2.');
}

// Sabhi settings ko ek jagah export karna
module.exports = {
  PORT,
  HOST,
  NODE_ENV,
  ALLOWED_ORIGINS,
  JSON_LIMIT,
  TRUST_PROXY_HOPS
};
