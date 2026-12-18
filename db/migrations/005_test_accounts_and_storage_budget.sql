ALTER TABLE users ADD COLUMN qa_account boolean NOT NULL DEFAULT false;

-- Archive only inactive, identifiable fixtures created by previous browser tests.
UPDATE users u SET qa_account=true
WHERE u.deactivated_at IS NOT NULL AND (
  (u.email LIKE '%@example.test' AND (
    u.name IN ('Temporary QA supervisor', 'Temporary QA staff', 'Temporary academic QA owner', 'Temporary QA academic supervisor', 'Temporary SOP QA supervisor')
    OR u.name ~ '^Temporary (SOP )?QA student [AB] [a-f0-9]{12}$'
  ))
  OR (u.role='student' AND u.name ~ '^Disposable (reset|logbook( photo)?) test [a-f0-9]+$'
    AND EXISTS (SELECT 1 FROM students s WHERE s.user_id=u.user_id AND s.programme='Disposable test' AND s.matric_no='QA-' || regexp_replace(u.name,'^.* ','')))
);

-- Reserve space globally as well as per account. Pending files and queued deletions
-- continue counting until Blob confirms that the storage has been reclaimed.
CREATE OR REPLACE FUNCTION reserve_upload_space() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_used bigint;
  project_used bigint;
BEGIN
  IF NEW.pathname IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(5831, 0);
  SELECT COALESCE(sum(bytes) FILTER (WHERE uploaded_by=NEW.uploaded_by),0), COALESCE(sum(bytes),0)
  INTO account_used, project_used FROM (
    SELECT uploaded_by,size_bytes AS bytes FROM attachments
    UNION ALL SELECT uploaded_by,size_bytes AS bytes FROM blob_deletions
  ) AS usage;
  IF account_used + NEW.size_bytes > 262144000 OR project_used + NEW.size_bytes > 786432000 THEN
    RAISE EXCEPTION 'Storage quota exceeded' USING ERRCODE='P5001';
  END IF;
  RETURN NEW;
END $$;
