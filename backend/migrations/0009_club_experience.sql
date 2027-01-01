ALTER TABLE club_rooms ADD COLUMN cover_image_key TEXT;
ALTER TABLE club_rooms ADD COLUMN cover_image_type TEXT;
CREATE TABLE club_chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL REFERENCES club_rooms(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1200), created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE INDEX club_chat_room_idx ON club_chat_messages(room_id,id);
CREATE TABLE club_reactions (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL REFERENCES club_rooms(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, emoji TEXT NOT NULL CHECK(emoji IN ('👏','❤️','😂','🎉','👍')), created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE INDEX club_reactions_room_idx ON club_reactions(room_id,id);
CREATE TABLE club_recording_sessions (id TEXT PRIMARY KEY, room_id TEXT NOT NULL REFERENCES club_rooms(id) ON DELETE CASCADE, started_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL CHECK(status IN ('pending','recording','declined','ended','cancelled')), created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), started_at TEXT, ended_at TEXT);
CREATE UNIQUE INDEX club_recording_active_idx ON club_recording_sessions(room_id) WHERE status IN ('pending','recording');
CREATE TABLE club_recording_consents (session_id TEXT NOT NULL REFERENCES club_recording_sessions(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined')), responded_at TEXT, PRIMARY KEY(session_id,user_id));
