import './database-url';

// Silences pino for the duration of the suite — the assertions are the output
// that matters, and request logs bury them.
process.env.LOG_LEVEL = 'silent';

// `env.ts` only falls back to development placeholders outside production.
process.env.NODE_ENV = 'test';

// Pinned so the redirect assertions hold regardless of what the developer's
// local .env says.
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.GOOGLE_CALLBACK_URL =
  'http://localhost:3000/api/v1/auth/google/callback';
