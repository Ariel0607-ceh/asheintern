ALTER TABLE users ADD COLUMN reset_token_digest text;
ALTER TABLE users ADD COLUMN reset_expires_at timestamptz;
ALTER TABLE users ADD COLUMN auth_version integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX users_reset_token_digest ON users(reset_token_digest)
  WHERE reset_token_digest IS NOT NULL;
