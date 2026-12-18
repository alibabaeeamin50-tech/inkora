ALTER TABLE users ADD COLUMN community_role_change_used INTEGER NOT NULL DEFAULT 0 CHECK(community_role_change_used IN (0,1));
