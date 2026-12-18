ALTER TABLE users ADD COLUMN community_code TEXT;
CREATE UNIQUE INDEX users_community_code_idx ON users(community_code) WHERE community_code IS NOT NULL;
ALTER TABLE counselor_links ADD COLUMN requested_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
