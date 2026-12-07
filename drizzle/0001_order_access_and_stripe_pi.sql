-- Additive only. Not applied to any shared/production DB by the security agent.
-- Apply via `npm run db:migrate` (ensureDatabase) or run manually after review.
-- Postgres:
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS access_token text;

-- MySQL / MariaDB (run separately if needed; ignore duplicate-column errors):
-- ALTER TABLE orders ADD COLUMN stripe_payment_intent_id VARCHAR(191) NULL;
-- ALTER TABLE orders ADD COLUMN access_token VARCHAR(128) NULL;
