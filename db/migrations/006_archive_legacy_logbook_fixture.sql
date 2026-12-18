-- Earlier logbook tests used a reserved, non-deliverable address rather than
-- the later Disposable test programme value.
UPDATE users SET qa_account=true
WHERE deactivated_at IS NOT NULL AND role='student'
  AND email LIKE '%@example.invalid'
  AND name ~ '^Disposable logbook test [a-f0-9]{10}$';
