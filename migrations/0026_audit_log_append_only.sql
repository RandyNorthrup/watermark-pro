-- Audit rows are evidence. The application only ever inserts them, and the
-- retention decision (PLAN.md Q3, 2026-09-05) is that nothing deletes them
-- automatically. These triggers make the database itself refuse any change to
-- or removal of an existing row, so a bug, a stray console query or a
-- compromised Worker cannot rewrite or erase history. Inserts are unaffected.
-- Some rows double as working data (invitation send budget, folder receipts);
-- those paths only read audit rows, so they are unaffected too.
-- A purge that the law requires is a manual maintenance step that drops and
-- re-creates these triggers; see docs/runbook.md, "Audit log retention".
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
