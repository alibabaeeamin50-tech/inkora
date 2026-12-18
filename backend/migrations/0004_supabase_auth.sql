ALTER TABLE users ADD COLUMN community_role TEXT NOT NULL DEFAULT 'student' CHECK(community_role IN ('student','advisor'));
ALTER TABLE users DROP COLUMN password_hash;
