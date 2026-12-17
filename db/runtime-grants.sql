-- Run as schema owner after migrations. Create the runtime LOGIN separately
-- using SQL, without owner, admin, or schema-creation privileges.
CREATE ROLE asheintern_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public TO asheintern_runtime;
GRANT SELECT, INSERT, UPDATE ON users, students, academic_invites, staff_invites, auth_limits TO asheintern_runtime;
GRANT SELECT, INSERT ON audit_log TO asheintern_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON session, attendance, daily_activities,
  sop, attachments, blob_deletions TO asheintern_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO asheintern_runtime;
-- Grant membership in asheintern_runtime to the dedicated application login.
