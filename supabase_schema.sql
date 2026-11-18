-- CivicAI schema generated from backend SQLAlchemy models.
-- Intended only for a clean Supabase database; existing databases require schema review first.
-- No records or tables are dropped. Application tables are backend-only: RLS is enabled
-- and anon/authenticated table privileges are revoked; no browser table policies are needed.
-- Prefer the versioned Alembic migrations for deployment. Do not execute remotely without review.

CREATE TABLE IF NOT EXISTS tenants (
	id SERIAL NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	slug VARCHAR(50) NOT NULL, 
	logo_url VARCHAR(500), 
	config JSON, 
	city_boundary TEXT, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS departments (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	slug VARCHAR(50) NOT NULL, 
	description VARCHAR(500), 
	head_name VARCHAR(100), 
	head_email VARCHAR(255), 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id)
);

CREATE TABLE IF NOT EXISTS wards (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	code VARCHAR(20) NOT NULL, 
	geometry TEXT, 
	population INTEGER, 
	area_sqkm FLOAT, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id)
);

CREATE TABLE IF NOT EXISTS sla_rules (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	department_id INTEGER NOT NULL, 
	category VARCHAR(50) NOT NULL, 
	priority VARCHAR(20) NOT NULL, 
	resolution_hours INTEGER NOT NULL, 
	escalation_l1_hours INTEGER NOT NULL, 
	escalation_l2_hours INTEGER NOT NULL, 
	escalation_l3_hours INTEGER NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id), 
	FOREIGN KEY(department_id) REFERENCES departments (id)
);

CREATE TABLE IF NOT EXISTS users (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	supabase_auth_id VARCHAR(36), 
	phone VARCHAR(20), 
	full_name VARCHAR(100) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	role VARCHAR(20) NOT NULL, 
	department_id INTEGER, 
	ward_id INTEGER, 
	is_active BOOLEAN NOT NULL, 
	civic_points INTEGER NOT NULL, 
	avatar_url VARCHAR(500), 
	preferred_language VARCHAR(5) NOT NULL, 
	refresh_token_hash VARCHAR(255), 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id), 
	FOREIGN KEY(department_id) REFERENCES departments (id), 
	FOREIGN KEY(ward_id) REFERENCES wards (id)
);

CREATE TABLE IF NOT EXISTS api_keys (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	key_hash VARCHAR(255) NOT NULL, 
	key_prefix VARCHAR(10) NOT NULL, 
	scopes VARCHAR(500) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	last_used_at TIMESTAMP WITHOUT TIME ZONE, 
	expires_at TIMESTAMP WITHOUT TIME ZONE, 
	created_by_id INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id), 
	UNIQUE (key_hash), 
	FOREIGN KEY(created_by_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	actor_id INTEGER, 
	actor_email VARCHAR(255), 
	action VARCHAR(50) NOT NULL, 
	resource_type VARCHAR(30) NOT NULL, 
	resource_id INTEGER, 
	old_value TEXT, 
	new_value TEXT, 
	ip_address VARCHAR(45), 
	user_agent VARCHAR(500), 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id), 
	FOREIGN KEY(actor_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS complaints (
	id SERIAL NOT NULL, 
	tenant_id INTEGER NOT NULL, 
	tracking_id VARCHAR(20) NOT NULL, 
	citizen_id INTEGER, 
	is_anonymous BOOLEAN NOT NULL, 
	title VARCHAR(200) NOT NULL, 
	description TEXT, 
	category VARCHAR(50) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	priority VARCHAR(20) NOT NULL, 
	priority_score INTEGER NOT NULL, 
	latitude FLOAT NOT NULL, 
	longitude FLOAT NOT NULL, 
	address VARCHAR(500), 
	ward_id INTEGER, 
	department_id INTEGER, 
	assigned_to_id INTEGER, 
	sla_deadline TIMESTAMP WITHOUT TIME ZONE, 
	escalation_level VARCHAR(5), 
	is_sla_breached BOOLEAN NOT NULL, 
	ai_category VARCHAR(50), 
	ai_confidence FLOAT, 
	ai_priority VARCHAR(20), 
	ai_priority_reasons TEXT, 
	needs_human_review BOOLEAN NOT NULL, 
	parent_complaint_id INTEGER, 
	affected_count INTEGER NOT NULL, 
	duplicate_score FLOAT, 
	citizen_rating INTEGER, 
	citizen_feedback TEXT, 
	source VARCHAR(20) NOT NULL, 
	language VARCHAR(5) NOT NULL, 
	is_synthetic BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	resolved_at TIMESTAMP WITHOUT TIME ZONE, 
	closed_at TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id), 
	FOREIGN KEY(citizen_id) REFERENCES users (id), 
	FOREIGN KEY(ward_id) REFERENCES wards (id), 
	FOREIGN KEY(department_id) REFERENCES departments (id), 
	FOREIGN KEY(assigned_to_id) REFERENCES users (id), 
	FOREIGN KEY(parent_complaint_id) REFERENCES complaints (id)
);

CREATE TABLE IF NOT EXISTS notifications (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	title VARCHAR(200) NOT NULL, 
	message TEXT NOT NULL, 
	notification_type VARCHAR(20) NOT NULL, 
	reference_type VARCHAR(30), 
	reference_id INTEGER, 
	is_read BOOLEAN NOT NULL, 
	sent_at TIMESTAMP WITHOUT TIME ZONE, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS ai_predictions (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	model_name VARCHAR(50) NOT NULL, 
	model_version VARCHAR(20) NOT NULL, 
	prediction_type VARCHAR(30) NOT NULL, 
	predicted_value VARCHAR(100) NOT NULL, 
	confidence FLOAT NOT NULL, 
	details TEXT, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assignments (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	assignee_id INTEGER NOT NULL, 
	assigned_by_id INTEGER, 
	reason TEXT, 
	is_active BOOLEAN NOT NULL, 
	assigned_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	completed_at TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
	FOREIGN KEY(assignee_id) REFERENCES users (id), 
	FOREIGN KEY(assigned_by_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS complaint_events (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	event_type VARCHAR(50) NOT NULL, 
	old_value VARCHAR(100), 
	new_value VARCHAR(100), 
	description TEXT, 
	actor_id INTEGER, 
	actor_name VARCHAR(100), 
	is_public BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
	FOREIGN KEY(actor_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS complaint_links (
	id SERIAL NOT NULL, 
	parent_id INTEGER NOT NULL, 
	child_id INTEGER NOT NULL, 
	link_type VARCHAR(20) NOT NULL, 
	similarity_score FLOAT, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(parent_id) REFERENCES complaints (id) ON DELETE CASCADE, 
	FOREIGN KEY(child_id) REFERENCES complaints (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS complaint_media (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	file_path VARCHAR(500) NOT NULL, 
	file_name VARCHAR(255) NOT NULL, 
	file_size INTEGER NOT NULL, 
	mime_type VARCHAR(50) NOT NULL, 
	media_type VARCHAR(20) NOT NULL, 
	image_hash VARCHAR(64), 
	"order" INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS feedback (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	rating INTEGER NOT NULL, 
	comment TEXT, 
	is_verified BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS upvotes (
	id SERIAL NOT NULL, 
	complaint_id INTEGER NOT NULL, 
	user_id INTEGER, 
	session_id VARCHAR(64), 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS ai_corrections (
	id SERIAL NOT NULL, 
	prediction_id INTEGER NOT NULL, 
	corrected_by_id INTEGER NOT NULL, 
	corrected_value VARCHAR(100) NOT NULL, 
	reason TEXT, 
	created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (prediction_id), 
	FOREIGN KEY(prediction_id) REFERENCES ai_predictions (id) ON DELETE CASCADE, 
	FOREIGN KEY(corrected_by_id) REFERENCES users (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_tenants_slug ON tenants (slug);
CREATE INDEX IF NOT EXISTS ix_departments_slug ON departments (slug);
CREATE INDEX IF NOT EXISTS ix_departments_tenant_id ON departments (tenant_id);
CREATE INDEX IF NOT EXISTS ix_wards_code ON wards (code);
CREATE INDEX IF NOT EXISTS ix_wards_tenant_id ON wards (tenant_id);
CREATE INDEX IF NOT EXISTS ix_sla_rules_department_id ON sla_rules (department_id);
CREATE INDEX IF NOT EXISTS ix_sla_rules_tenant_id ON sla_rules (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_supabase_auth_id ON users (supabase_auth_id);
CREATE INDEX IF NOT EXISTS ix_users_tenant_id ON users (tenant_id);
CREATE INDEX IF NOT EXISTS ix_api_keys_tenant_id ON api_keys (tenant_id);
CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS ix_audit_logs_created_at ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS ix_audit_logs_tenant_id ON audit_logs (tenant_id);
CREATE INDEX IF NOT EXISTS ix_complaints_category ON complaints (category);
CREATE INDEX IF NOT EXISTS ix_complaints_created_at ON complaints (created_at);
CREATE INDEX IF NOT EXISTS ix_complaints_department_id ON complaints (department_id);
CREATE INDEX IF NOT EXISTS ix_complaints_priority ON complaints (priority);
CREATE INDEX IF NOT EXISTS ix_complaints_status ON complaints (status);
CREATE INDEX IF NOT EXISTS ix_complaints_tenant_id ON complaints (tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_complaints_tracking_id ON complaints (tracking_id);
CREATE INDEX IF NOT EXISTS ix_complaints_ward_id ON complaints (ward_id);
CREATE INDEX IF NOT EXISTS ix_notifications_user_id ON notifications (user_id);
CREATE INDEX IF NOT EXISTS ix_ai_predictions_complaint_id ON ai_predictions (complaint_id);
CREATE INDEX IF NOT EXISTS ix_assignments_assignee_id ON assignments (assignee_id);
CREATE INDEX IF NOT EXISTS ix_assignments_complaint_id ON assignments (complaint_id);
CREATE INDEX IF NOT EXISTS ix_complaint_events_complaint_id ON complaint_events (complaint_id);
CREATE INDEX IF NOT EXISTS ix_complaint_links_child_id ON complaint_links (child_id);
CREATE INDEX IF NOT EXISTS ix_complaint_links_parent_id ON complaint_links (parent_id);
CREATE INDEX IF NOT EXISTS ix_complaint_media_complaint_id ON complaint_media (complaint_id);
CREATE INDEX IF NOT EXISTS ix_feedback_complaint_id ON feedback (complaint_id);
CREATE INDEX IF NOT EXISTS ix_feedback_user_id ON feedback (user_id);
CREATE INDEX IF NOT EXISTS ix_upvotes_complaint_id ON upvotes (complaint_id);

INSERT INTO tenants (name, slug, is_active)
SELECT 'Dehradun Municipal Corporation', 'dehradun', TRUE
WHERE NOT EXISTS (SELECT 1 FROM tenants);

ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tenants" FROM anon, authenticated;
ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "departments" FROM anon, authenticated;
ALTER TABLE "wards" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "wards" FROM anon, authenticated;
ALTER TABLE "sla_rules" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "sla_rules" FROM anon, authenticated;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "users" FROM anon, authenticated;
ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "api_keys" FROM anon, authenticated;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "audit_logs" FROM anon, authenticated;
ALTER TABLE "complaints" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "complaints" FROM anon, authenticated;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "notifications" FROM anon, authenticated;
ALTER TABLE "ai_predictions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ai_predictions" FROM anon, authenticated;
ALTER TABLE "assignments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "assignments" FROM anon, authenticated;
ALTER TABLE "complaint_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "complaint_events" FROM anon, authenticated;
ALTER TABLE "complaint_links" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "complaint_links" FROM anon, authenticated;
ALTER TABLE "complaint_media" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "complaint_media" FROM anon, authenticated;
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "feedback" FROM anon, authenticated;
ALTER TABLE "upvotes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "upvotes" FROM anon, authenticated;
ALTER TABLE "ai_corrections" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ai_corrections" FROM anon, authenticated;
