BEGIN;
CREATE TABLE session (sid varchar PRIMARY KEY,sess json NOT NULL,expire timestamp NOT NULL);
CREATE INDEX session_expiry ON session(expire);
CREATE TABLE auth_limits (key text PRIMARY KEY,period timestamptz NOT NULL,hits integer NOT NULL);
CREATE TABLE users (
  user_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL CHECK (email = lower(trim(email))),
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('student','sv_academic','sv_internship')),
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz,
  UNIQUE(email)
);
CREATE TABLE students (
  student_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL UNIQUE REFERENCES users,
  academic_sv_id integer REFERENCES users,
  internship_sv_id integer NOT NULL REFERENCES users,
  matric_no text NOT NULL,
  programme text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK(end_date >= start_date)
);
CREATE TABLE attendance (
  attendance_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students,
  date date NOT NULL,
  check_in time,
  check_out time,
  status text NOT NULL CHECK(status IN ('Present','Late','Absent','Leave')),
  remarks text,
  UNIQUE(student_id,date),
  CHECK(check_out IS NULL OR (check_in IS NOT NULL AND check_out >= check_in))
);
CREATE TABLE daily_activities (
  activity_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students,
  date date NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  hours_spent numeric(5,2) NOT NULL CHECK(hours_spent > 0 AND hours_spent <= 24)
);
CREATE TABLE sop (
  sop_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_by integer NOT NULL REFERENCES users,
  title text NOT NULL,
  category text NOT NULL,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE attachments (
  attachment_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sop_id integer REFERENCES sop ON DELETE CASCADE,
  activity_id integer REFERENCES daily_activities ON DELETE CASCADE,
  uploaded_by integer NOT NULL REFERENCES users,
  pathname text UNIQUE,
  blob_url text,
  video_url text,
  filename text NOT NULL,
  ready boolean NOT NULL DEFAULT false,
  media_type text NOT NULL,
  size_bytes bigint CHECK(size_bytes >= 0),
  CHECK(num_nonnulls(sop_id,activity_id)=1),
  CHECK(num_nonnulls(pathname,video_url)=1)
);
CREATE TABLE blob_deletions (pathname text PRIMARY KEY, queued_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION enqueue_blob_deletion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.pathname IS NOT NULL THEN INSERT INTO blob_deletions(pathname) VALUES(OLD.pathname) ON CONFLICT DO NOTHING; END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER attachment_removed AFTER DELETE ON attachments FOR EACH ROW EXECUTE FUNCTION enqueue_blob_deletion();
CREATE TABLE academic_invites (
  token_digest text PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students,
  email text NOT NULL,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX academic_invites_pending ON academic_invites(student_id) WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE TABLE audit_log (
  audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id integer NOT NULL REFERENCES users,
  student_id integer NOT NULL REFERENCES students,
  record_type text NOT NULL,
  record_id integer NOT NULL,
  action text NOT NULL,
  old_value jsonb NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
