ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('student', 'sv_academic', 'sv_internship', 'staff'));

CREATE TABLE staff_invites (
  email text PRIMARY KEY,
  token_digest text NOT NULL UNIQUE,
  invited_by integer NOT NULL REFERENCES users,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz
);

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'asheintern_runtime') THEN
    GRANT SELECT, INSERT, UPDATE ON staff_invites TO asheintern_runtime;
  END IF;
END
$$;
