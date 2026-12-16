-- The app connects as its own role, app_user. Its password is set outside the repo (ALTER ROLE app_user PASSWORD ...).
-- Row level security is on everywhere. Only app_user has a policy, so the public Data API (anon, authenticated) reads nothing.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN CREATE ROLE app_user NOLOGIN; END IF; END $$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_user;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "members" TO app_user;--> statement-breakpoint
ALTER TABLE "members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "members" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "sessions" TO app_user;--> statement-breakpoint
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "sessions" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "settings" TO app_user;--> statement-breakpoint
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "settings" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "services" TO app_user;--> statement-breakpoint
ALTER TABLE "services" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "services" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "rate_card_changes" TO app_user;--> statement-breakpoint
ALTER TABLE "rate_card_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "rate_card_changes" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "leads" TO app_user;--> statement-breakpoint
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "leads" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "notes" TO app_user;--> statement-breakpoint
ALTER TABLE "notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "notes" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "proposals" TO app_user;--> statement-breakpoint
ALTER TABLE "proposals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "proposals" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "proposal_items" TO app_user;--> statement-breakpoint
ALTER TABLE "proposal_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "proposal_items" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "case_studies" TO app_user;--> statement-breakpoint
ALTER TABLE "case_studies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "case_studies" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "proposal_case_studies" TO app_user;--> statement-breakpoint
ALTER TABLE "proposal_case_studies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "proposal_case_studies" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "activity" TO app_user;--> statement-breakpoint
ALTER TABLE "activity" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "activity" TO app_user USING (true) WITH CHECK (true);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "proposal_views" TO app_user;--> statement-breakpoint
ALTER TABLE "proposal_views" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "app_user_all" ON "proposal_views" TO app_user USING (true) WITH CHECK (true);
--> statement-breakpoint
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated; END IF; END $$;
