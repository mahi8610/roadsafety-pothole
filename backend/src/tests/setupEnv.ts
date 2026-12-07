// Provide deterministic test env vars so unit/integration tests run without a real .env file.
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';
process.env.PORT = process.env.PORT || '4000';
process.env.CORS_ORIGINS = process.env.CORS_ORIGINS || 'http://localhost:5173';
