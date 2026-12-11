ALTER TABLE attendance ADD COLUMN time_source text NOT NULL DEFAULT 'Unverified legacy entry';
ALTER TABLE attendance ALTER COLUMN time_source SET DEFAULT 'Manual entry';
ALTER TABLE attachments ADD COLUMN reserved_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE blob_deletions ADD COLUMN uploaded_by integer REFERENCES users;
ALTER TABLE blob_deletions ADD COLUMN size_bytes bigint NOT NULL DEFAULT 0;
ALTER TABLE blob_deletions ADD COLUMN retry_after timestamptz NOT NULL DEFAULT now();
CREATE INDEX attachment_owner ON attachments(uploaded_by);
CREATE INDEX cleanup_owner ON blob_deletions(uploaded_by);

CREATE FUNCTION reserve_upload_space() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE used bigint;
BEGIN
  IF NEW.pathname IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(5831, NEW.uploaded_by);
  SELECT COALESCE(sum(bytes),0) INTO used FROM (
    SELECT size_bytes AS bytes FROM attachments WHERE uploaded_by=NEW.uploaded_by
    UNION ALL SELECT size_bytes FROM blob_deletions WHERE uploaded_by=NEW.uploaded_by
  ) AS usage;
  IF used + NEW.size_bytes > 262144000 THEN
    RAISE EXCEPTION 'Storage quota exceeded' USING ERRCODE='P5001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attachment_quota BEFORE INSERT ON attachments FOR EACH ROW EXECUTE FUNCTION reserve_upload_space();

CREATE OR REPLACE FUNCTION enqueue_blob_deletion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.pathname IS NOT NULL THEN
    INSERT INTO blob_deletions(pathname,uploaded_by,size_bytes,retry_after)
    VALUES(OLD.pathname,OLD.uploaded_by,OLD.size_bytes,
      GREATEST(now(),OLD.reserved_at+interval '10 minutes')) ON CONFLICT DO NOTHING;
  END IF;
  RETURN OLD;
END $$;
