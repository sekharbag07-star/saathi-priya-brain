
/*
SAATHI PRIYA - INDEPENDENT BRAIN SERVER

Kaam:
1. Central configuration load karna.
2. Security middleware lagana.
3. Health API ko public rakhna.
4. Brain API ko API key se protect karna.
5. Registration API ko API key se protect karna.
6. Malik Login API connect karna.
7. Malik Session Verification API connect karna.
8. Malik Logout API connect karna.
9. Unknown routes aur errors ko sahi status ke saath handle karna.
10. Server shutdown par SQLite database safely close karna.
*/

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const {
  PORT,
  HOST,
  NODE_ENV,
  ALLOWED_ORIGINS,
  JSON_LIMIT,
  TRUST_PROXY_HOPS
} = require('./src/config/brain_config');

const {
  closeDatabase
} = require('./src/storage/database');

const healthRoutes = require('./src/routes/health_routes');
const brainRoutes = require('./src/routes/brain_routes');
const registrationRoutes = require('./src/routes/registration_routes');
const malikAuthRoutes = require('./src/routes/malik_auth_routes');
const malikSessionRoutes = require('./src/routes/malik_session_routes');
const malikLogoutRoutes = require('./src/routes/malik_logout_routes');
const malikPasswordRoutes = require('./src/routes/malik_password_routes');
const appKeyRoutes = require('./src/routes/app_key_routes');
const demoAppRoutes = require('./src/routes/demo_app_routes');
const memoryRoutes = require('./src/routes/memory_routes');

const apiAuth = require('./src/middleware/api_auth');
const { createPersistentRateLimiter } = require('./src/middleware/rate_limit');
const errorHandler = require('./src/middleware/error_handler');
const { createHttpsEnforcement } = require('./src/middleware/https_enforcement');
const { validateEnvironment } = require('./src/config/environment');
const environmentStatus = validateEnvironment();
if (!environmentStatus.valid) {
  throw new Error(`Environment configuration invalid: ${environmentStatus.problems.join('; ')}`);
}

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', TRUST_PROXY_HOPS);

// Production traffic must arrive over HTTPS, directly or through a trusted proxy.
app.use(createHttpsEnforcement(NODE_ENV));

// Basic security headers
app.use(helmet());

// CORS: sirf configured browser origins allowed hain
app.use(cors({
  origin: function (origin, callback) {
    // Non-browser requests, jaise local scripts, allow hain
    if (!origin) {
      return callback(null, true);
    }

    if (ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error(
      'Yeh app API access ke liye authorized nahi hai.'
    );

    error.status = 403;
    return callback(error);
  }
}));

// JSON request size limit
app.use(express.json({ limit: JSON_LIMIT }));

// Public Health API
app.use('/', healthRoutes);

// Malik Login API
// The dedicated login limiter remains in place; this broader limit also
// protects session verification, logout and password-change endpoints.
app.use('/api/malik', createPersistentRateLimiter({ name: 'malik_api_ip', windowMs: 60 * 1000, limit: 60 }));
app.use('/api/malik', malikAuthRoutes);

// Malik Session Verification API
app.use('/api/malik', malikSessionRoutes);

// Malik Logout API
app.use('/api/malik', malikLogoutRoutes);
app.use('/api/malik', malikPasswordRoutes);

// Private Brain API: IP limit before auth, then per-app limit after identity is known.
app.use('/brain', createPersistentRateLimiter({ name: 'brain_ip', windowMs: 60 * 1000, limit: 120 }));
app.use('/brain', apiAuth);
app.use('/brain', createPersistentRateLimiter({ name: 'brain_api', windowMs: 60 * 1000, limit: 60, keyGenerator: req => `${req.ip}:${req.appIdentity && req.appIdentity.appId || 'unknown'}` }));
app.use('/', brainRoutes);

// Private APIs: limit by IP before authentication and by app after identity is known.
app.use('/api', createPersistentRateLimiter({ name: 'api_ip', windowMs: 60 * 1000, limit: 180 }));
app.use('/api', apiAuth);
app.use('/api', createPersistentRateLimiter({ name: 'api_app', windowMs: 60 * 1000, limit: 120, keyGenerator: req => `${req.ip}:${req.appIdentity && req.appIdentity.appId || 'unknown'}` }));
app.use('/api', registrationRoutes);
app.use('/api', appKeyRoutes);
app.use('/api', demoAppRoutes);
app.use('/api', memoryRoutes);

// Unknown route handler
app.use((req, res) => {
  res.set('Cache-Control', 'no-store');
  return res.status(404).json({
    success: false,
    message: 'Yeh API route available nahi hai.'
  });
});

// Central error handler — sensitive internal error messages are not returned or logged.
app.use(errorHandler);

// Server start karna
const server = app.listen(PORT, HOST, () => {
  console.log('-----------------------------------');
  console.log('SAATHI PRIYA BRAIN SERVER');
  console.log('Server listening on:', HOST + ':' + PORT);
  console.log('Environment:', NODE_ENV);
  console.log('Health API path: /health');
  console.log('Protected Brain API path: /brain');
  console.log('Protected Registration API path: /api/registration/requests');
  console.log('Malik Login API path: POST /api/malik/login');
  console.log('Malik Session API path: GET /api/malik/session');
  console.log('Malik Logout API path: POST /api/malik/logout');
  console.log('API Authentication: Enabled');
  console.log('Graceful Shutdown: Enabled');
  console.log('-----------------------------------');
});

// Shutdown ko ek hi baar chalne dena
let shutdownStarted = false;

function shutdown(signal) {
  if (shutdownStarted) {
    return;
  }

  shutdownStarted = true;

  console.log('\n' + signal + ' received. Server safely shutdown ho raha hai...');

  // Pehle server ko close karna, taaki naye connections accept na hon
  server.close((error) => {
    if (error) {
      console.error('Server close error:', error.message);
      process.exitCode = 1;
    }

    // Server close hone ke baad SQLite database close karna
    try {
      closeDatabase();
      console.log('SQLite database connection closed.');
    } catch (databaseError) {
      console.error('Database close error:', databaseError.message);
      process.exitCode = 1;
    }

    console.log('SAATHI PRIYA server shutdown complete.');
  });
}

// Ctrl+C aur operating system shutdown signals
process.once('SIGINT', () => {
  shutdown('SIGINT');
});

process.once('SIGTERM', () => {
  shutdown('SIGTERM');
});

// Startup errors ko handle karna
server.on('error', (error) => {
  console.error('Server startup error:', error.message);
  process.exitCode = 1;

  // Server start na ho paye toh database connection bhi close karna
  try {
    closeDatabase();
    console.log('SQLite database connection closed after server error.');
  } catch (databaseError) {
    console.error('Database close error:', databaseError.message);
  }
});
