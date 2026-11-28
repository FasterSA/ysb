-- Audit log is append-only: block UPDATE and DELETE at the database level.
CREATE OR REPLACE FUNCTION ysb_audit_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION ysb_audit_immutable();

-- Jury scores cannot change once locked.
CREATE OR REPLACE FUNCTION ysb_jury_score_lock() RETURNS trigger AS $$
BEGIN
  IF OLD."lockedAt" IS NOT NULL THEN
    RAISE EXCEPTION 'Jury score is locked';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER jury_score_locked BEFORE UPDATE ON "JuryScore"
  FOR EACH ROW EXECUTE FUNCTION ysb_jury_score_lock();

-- Case-insensitive search helpers
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS profile_name_trgm ON "Profile" USING gin ("fullName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS business_name_trgm ON "Business" USING gin ("name" gin_trgm_ops);
