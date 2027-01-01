
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDir =
  process.env.STORAGE_DIR || path.join(__dirname, "..", "data");

fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "waltajjii.db");
const db = new Database(dbPath);

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

// Create users first because other tables reference users(id).
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
   bio TEXT NOT NULL DEFAULT '',
avatar_path TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
    media_path TEXT,
    media_type TEXT CHECK(
      media_type IS NULL OR media_type IN ('image', 'video', 'document')
    ),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON messages(sender_id, receiver_id, id);

  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL DEFAULT 'member'
      CHECK(role IN ('admin', 'member')),
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, user_id),
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS group_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_group_members_user
  ON group_members(user_id, group_id);

  CREATE INDEX IF NOT EXISTS idx_group_messages_group
  ON group_messages(group_id, id);
`);


// Add profile fields to existing Waltajjii databases without deleting user data.
const profileColumnNames = db.prepare("PRAGMA table_info(users)").all().map(column => column.name);
const profileMigrations = [
  ["professional_title", "TEXT NOT NULL DEFAULT ''"],
  ["organization", "TEXT NOT NULL DEFAULT ''"],
  ["department", "TEXT NOT NULL DEFAULT ''"],
  ["location", "TEXT NOT NULL DEFAULT ''"],
  ["website", "TEXT NOT NULL DEFAULT ''"],
  ["profile_mode", "TEXT NOT NULL DEFAULT 'both'"],
  ["full_name", "TEXT NOT NULL DEFAULT ''"],
  ["profile_background", "TEXT NOT NULL DEFAULT 'mist'"]
];
for (const [column, definition] of profileMigrations) {
  if (!profileColumnNames.includes(column)) {
    db.exec(`ALTER TABLE users ADD COLUMN ${column} ${definition}`);
  }
}
// Safely add the bio field to existing databases.
const userColumns = db.prepare("PRAGMA table_info(users)").all();

if (!userColumns.some(column => column.name === "bio")) {
  db.exec("ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''");
}
const avatarColumn = db.prepare("PRAGMA table_info(users)").all();

if (!avatarColumn.some(column => column.name === "avatar_path")) {
  db.exec("ALTER TABLE users ADD COLUMN avatar_path TEXT");
}
// Phase 2 social features: follows, connection requests, posts, comments, likes and notifications.
db.exec("CREATE TABLE IF NOT EXISTS follows (follower_id INTEGER NOT NULL, following_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (follower_id, following_id), CHECK (follower_id != following_id), FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE)");
db.exec("CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id, follower_id)");
db.exec("CREATE TABLE IF NOT EXISTS connection_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, requester_id INTEGER NOT NULL, recipient_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK (requester_id != recipient_id), FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE)");
db.exec("CREATE INDEX IF NOT EXISTS idx_connection_requests_recipient ON connection_requests(recipient_id, status, id)");
db.exec("CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 2000), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
db.exec("CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id, id)");
db.exec("CREATE TABLE IF NOT EXISTS post_likes (post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (post_id, user_id), FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
db.exec("CREATE TABLE IF NOT EXISTS post_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1000), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
db.exec("CREATE INDEX IF NOT EXISTS idx_post_comments_post ON post_comments(post_id, id)");
db.exec("CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, actor_id INTEGER, type TEXT NOT NULL, entity_id INTEGER, message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL)");
db.exec("CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, id)");

/* Phase 3: public/private channels with admin-only broadcast publishing. */
db.exec(`
  CREATE TABLE IF NOT EXISTS channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
    description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 300),
    visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','private')),
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS channel_members (
    channel_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner','admin','member')),
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (channel_id, user_id),
    FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS channel_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_channel_members_user ON channel_members(user_id, channel_id);
  CREATE INDEX IF NOT EXISTS idx_channel_messages_channel ON channel_messages(channel_id, id);
`);
// Phase 5: ephemeral Moments expire automatically after 24 hours.
db.exec(`
  CREATE TABLE IF NOT EXISTS moments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL DEFAULT '' CHECK(length(content) <= 500),
    media_path TEXT,
    media_type TEXT CHECK(media_type IS NULL OR media_type IN ('image','video')),
    audience TEXT NOT NULL DEFAULT 'followers' CHECK(audience IN ('everyone','followers')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT NOT NULL DEFAULT (datetime('now', '+24 hours')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CHECK(length(content) > 0 OR media_path IS NOT NULL)
  );
  CREATE INDEX IF NOT EXISTS idx_moments_expiry ON moments(expires_at, user_id);
  CREATE INDEX IF NOT EXISTS idx_moments_user ON moments(user_id, id);
`);

/* Phase 13: durable direct-message delivery and read receipts. */
const messageColumnNames = db.prepare("PRAGMA table_info(messages)").all().map(column => column.name);
for (const [column, definition] of [
  ["delivered_at", "TEXT"],
  ["read_at", "TEXT"]
]) {
  if (!messageColumnNames.includes(column)) {
    db.exec(`ALTER TABLE messages ADD COLUMN ${column} ${definition}`);
  }
}
db.exec("CREATE INDEX IF NOT EXISTS idx_messages_receipts ON messages(receiver_id, sender_id, read_at, delivered_at)");

/* Phase 14: direct-message replies and emoji reactions. */
const replyColumnNames = db.prepare("PRAGMA table_info(messages)").all().map(column => column.name);
if (!replyColumnNames.includes("reply_to_message_id")) {
  db.exec("ALTER TABLE messages ADD COLUMN reply_to_message_id INTEGER REFERENCES messages(id) ON DELETE SET NULL");
}
db.exec(`
  CREATE TABLE IF NOT EXISTS message_reactions (
    message_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    emoji TEXT NOT NULL CHECK(length(emoji) BETWEEN 1 AND 16),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id, user_id, emoji),
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_message_reactions_message
  ON message_reactions(message_id, emoji);
`);

/* Phase 17: record when a sender edits a text message. */
const editColumns = db.prepare("PRAGMA table_info(messages)").all().map(column => column.name);
if (!editColumns.includes("edited_at")) {
  db.exec("ALTER TABLE messages ADD COLUMN edited_at TEXT");
}

/* Phase 16: per-user message hiding and sender-controlled deletion for everyone. */
const deletionColumns = db.prepare("PRAGMA table_info(messages)").all().map(column => column.name);
for (const [column, definition] of [
  ["deleted_at", "TEXT"],
  ["deleted_by", "INTEGER REFERENCES users(id)"]
]) {
  if (!deletionColumns.includes(column)) db.exec(`ALTER TABLE messages ADD COLUMN ${column} ${definition}`);
}
db.exec(`
  CREATE TABLE IF NOT EXISTS message_hidden_for (
    message_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    hidden_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (message_id, user_id),
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_message_hidden_user
  ON message_hidden_for(user_id, message_id);
`);

/* Phase 15A: retain the original sender when a direct message is forwarded. */
const forwardingColumns = db.prepare("PRAGMA table_info(messages)").all().map(column => column.name);
if (!forwardingColumns.includes("forwarded_from_username")) {
  db.exec("ALTER TABLE messages ADD COLUMN forwarded_from_username TEXT");
}



/* Phase 19: group media, replies, reactions, edits and deletions. */
db.exec(`
  CREATE TABLE IF NOT EXISTS group_message_reactions (
    group_message_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    emoji TEXT NOT NULL CHECK(length(emoji) BETWEEN 1 AND 16),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_message_id, user_id, emoji),
    FOREIGN KEY (group_message_id) REFERENCES group_messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_message_reactions_message
  ON group_message_reactions(group_message_id, emoji);
`);
const groupMessageColumns = db.prepare("PRAGMA table_info(group_messages)").all().map(column => column.name);
for (const [column, definition] of [
  ["media_path", "TEXT"],
  ["media_type", "TEXT"],
  ["reply_to_message_id", "INTEGER REFERENCES group_messages(id) ON DELETE SET NULL"],
  ["edited_at", "TEXT"],
  ["deleted_at", "TEXT"]
]) {
  if (!groupMessageColumns.includes(column)) db.exec(`ALTER TABLE group_messages ADD COLUMN ${column} ${definition}`);
}

/* Phase 21: per-member group delivery and read receipts. */
const groupReceiptTableExists = db.prepare(
  "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'group_message_receipts'"
).get();
db.exec(`
  CREATE TABLE IF NOT EXISTS group_message_receipts (
    group_message_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    delivered_at TEXT,
    read_at TEXT,
    PRIMARY KEY (group_message_id, user_id),
    FOREIGN KEY (group_message_id) REFERENCES group_messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_message_receipts_user
  ON group_message_receipts(user_id, read_at, group_message_id);
`);
// Treat pre-Phase-21 history as already seen; receipts are tracked for new messages.
if (!groupReceiptTableExists) {
  db.exec(`
    INSERT OR IGNORE INTO group_message_receipts
      (group_message_id, user_id, delivered_at, read_at)
    SELECT gm.id, member.user_id, gm.created_at, gm.created_at
    FROM group_messages gm
    JOIN group_members member ON member.group_id = gm.group_id
    WHERE member.user_id != gm.sender_id
      AND datetime(gm.created_at) >= datetime(member.joined_at)
  `);
}

/* Phase 120: record ownership and purpose for newly uploaded private media. */
db.exec(`
  CREATE TABLE IF NOT EXISTS media_uploads (
    file_path TEXT PRIMARY KEY,
    owner_id INTEGER NOT NULL,
    purpose TEXT NOT NULL CHECK(purpose IN ('message','profile')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_media_uploads_owner
    ON media_uploads(owner_id, purpose, created_at DESC);
`);

/* Phase 129: encrypted TOTP enrollment, one-time recovery codes, and revocable sessions. */
const phase129UserColumns = db.prepare("PRAGMA table_info(users)").all().map(column => column.name);
for (const [column, definition] of [
  ["totp_secret_enc", "TEXT"],
  ["totp_pending_secret_enc", "TEXT"],
  ["totp_enabled_at", "TEXT"],
  ["totp_last_step", "INTEGER NOT NULL DEFAULT -1"],
  ["recovery_codes_json", "TEXT NOT NULL DEFAULT '[]'"]
]) {
  if (!phase129UserColumns.includes(column)) db.exec("ALTER TABLE users ADD COLUMN " + column + " " + definition);
}
db.exec(`
  CREATE TABLE IF NOT EXISTS auth_sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    device_label TEXT NOT NULL DEFAULT 'Unknown device',
    user_agent TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_active
    ON auth_sessions(user_id, revoked_at, expires_at);
`);

/* Phase 136: privacy-limited account security activity history. */
db.exec(`
  CREATE TABLE IF NOT EXISTS auth_security_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    event_type TEXT NOT NULL CHECK(event_type IN ('login','logout','session_revoked','other_sessions_revoked','two_factor_enabled','two_factor_disabled','password_changed','username_changed')),
    device_label TEXT NOT NULL DEFAULT 'Unknown device',
    session_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_auth_security_events_user ON auth_security_events(user_id, id DESC);
`);

// Phase 155: safely expand the existing SQLite audit-event CHECK constraint.
require("./security/security-audit-migration").migrateSecurityAuditEventTypes(db);


/* Phase 130: WebAuthn challenges and account passkey credentials. */
db.exec(`
  CREATE TABLE IF NOT EXISTS passkey_credentials (
    credential_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    public_key_cose TEXT NOT NULL,
    sign_count INTEGER NOT NULL DEFAULT 0,
    transports_json TEXT NOT NULL DEFAULT '[]',
    display_name TEXT NOT NULL DEFAULT 'My passkey',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_passkey_credentials_user
    ON passkey_credentials(user_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS passkey_challenges (
    challenge TEXT PRIMARY KEY,
    user_id INTEGER,
    purpose TEXT NOT NULL CHECK(purpose IN ('registration','authentication')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_passkey_challenges_expiry
    ON passkey_challenges(expires_at);
`);

module.exports = db;


/* Phase 23: group pinned messages and admin announcements. */
const phase23GroupColumns = db.prepare("PRAGMA table_info(group_messages)").all().map(column => column.name);
for (const [column, definition] of [
  ["is_announcement", "INTEGER NOT NULL DEFAULT 0"],
  ["pinned_at", "TEXT"],
  ["pinned_by", "INTEGER REFERENCES users(id)"]
]) {
  if (!phase23GroupColumns.includes(column)) db.exec(`ALTER TABLE group_messages ADD COLUMN ${column} ${definition}`);
}
db.exec("CREATE INDEX IF NOT EXISTS idx_group_messages_pinned ON group_messages(group_id, pinned_at)");


/* Phase 25A: secure group invitations. Only SHA-256 token hashes are stored. */
db.exec(`
  CREATE TABLE IF NOT EXISTS group_invitations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    use_limit INTEGER,
    use_count INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    CHECK (use_limit IS NULL OR use_limit BETWEEN 1 AND 1000),
    CHECK (use_count >= 0)
  );
  CREATE INDEX IF NOT EXISTS idx_group_invitations_group
    ON group_invitations(group_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS group_invitation_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invitation_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    event_type TEXT NOT NULL CHECK(event_type IN ('joined','requested','revoked')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (invitation_id) REFERENCES group_invitations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

/* Phase 25B-D: approval, group details/privacy, and membership activity. */
const phase25GroupColumns = db.prepare("PRAGMA table_info(groups)").all().map(column => column.name);
for (const [column, definition] of [
  ["description", "TEXT NOT NULL DEFAULT ''"],
  ["rules", "TEXT NOT NULL DEFAULT ''"],
  ["visibility", "TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','public'))"],
  ["approval_required", "INTEGER NOT NULL DEFAULT 0 CHECK(approval_required IN (0,1))"],
  ["member_list_visibility", "TEXT NOT NULL DEFAULT 'members' CHECK(member_list_visibility IN ('members','admins'))"]
]) {
  if (!phase25GroupColumns.includes(column)) db.exec("ALTER TABLE groups ADD COLUMN " + column + " " + definition);
}
db.exec(`
  CREATE TABLE IF NOT EXISTS group_join_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    invitation_id INTEGER,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TEXT,
    reviewed_by INTEGER,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invitation_id) REFERENCES group_invitations(id) ON DELETE SET NULL,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_group_join_requests_pending
    ON group_join_requests(group_id, user_id) WHERE status = 'pending';
  CREATE INDEX IF NOT EXISTS idx_group_join_requests_group
    ON group_join_requests(group_id, status, created_at DESC);
  CREATE TABLE IF NOT EXISTS group_activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    actor_id INTEGER,
    subject_user_id INTEGER,
    event_type TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_user_id) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_group_activity_group ON group_activity(group_id, id DESC);
`);


/* Phase 26: group polls and member votes. */
db.exec(`
  CREATE TABLE IF NOT EXISTS group_polls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    creator_id INTEGER NOT NULL,
    question TEXT NOT NULL CHECK(length(question) BETWEEN 1 AND 300),
    multiple_choice INTEGER NOT NULL DEFAULT 0 CHECK(multiple_choice IN (0,1)),
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TEXT,
    closed_by INTEGER,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (closed_by) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_group_polls_group ON group_polls(group_id, id DESC);
  CREATE TABLE IF NOT EXISTS group_poll_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    poll_id INTEGER NOT NULL,
    option_text TEXT NOT NULL CHECK(length(option_text) BETWEEN 1 AND 100),
    FOREIGN KEY (poll_id) REFERENCES group_polls(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_poll_options_poll ON group_poll_options(poll_id, id);
  CREATE TABLE IF NOT EXISTS group_poll_votes (
    poll_id INTEGER NOT NULL,
    option_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (poll_id, option_id, user_id),
    FOREIGN KEY (poll_id) REFERENCES group_polls(id) ON DELETE CASCADE,
    FOREIGN KEY (option_id) REFERENCES group_poll_options(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_poll_votes_option ON group_poll_votes(option_id);
`);


/* Phase 27: group events and member RSVPs. */
db.exec(`
  CREATE TABLE IF NOT EXISTS group_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    created_by INTEGER NOT NULL,
    title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
    description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 2000),
    starts_at TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '' CHECK(length(location) <= 200),
    reminder_minutes INTEGER NOT NULL DEFAULT 0 CHECK(reminder_minutes IN (0,5,10,15,30,60,1440)),
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cancelled_at TEXT,
    cancelled_by INTEGER,
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_group_events_group_start ON group_events(group_id, starts_at);
  CREATE TABLE IF NOT EXISTS group_event_rsvps (
    event_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    response TEXT NOT NULL CHECK(response IN ('going','maybe','not_going')),
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (event_id, user_id),
    FOREIGN KEY (event_id) REFERENCES group_events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_event_rsvps_event ON group_event_rsvps(event_id, response);
  CREATE TABLE IF NOT EXISTS group_event_reminder_deliveries (
    event_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    delivered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (event_id, user_id),
    FOREIGN KEY (event_id) REFERENCES group_events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_group_event_reminder_deliveries_user ON group_event_reminder_deliveries(user_id, delivered_at);
`);


// Phase 132: user-controlled blocking and private safety reports.
db.exec(`
  CREATE TABLE IF NOT EXISTS user_blocks (
    blocker_id INTEGER NOT NULL,
    blocked_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id),
    FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON user_blocks(blocked_id, blocker_id);
  CREATE TABLE IF NOT EXISTS user_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reporter_id INTEGER,
    target_user_id INTEGER,
    message_id INTEGER,
    reason TEXT NOT NULL CHECK(reason IN ('spam','harassment','hate_or_abuse','impersonation','inappropriate_content','other')),
    details TEXT NOT NULL DEFAULT '' CHECK(length(details) <= 500),
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_review','resolved','dismissed')),
    reviewed_by INTEGER,
    reviewed_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (target_user_id IS NOT NULL OR message_id IS NOT NULL),
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_user_reports_status ON user_reports(status, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_user_reports_reporter ON user_reports(reporter_id, created_at DESC);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS saved_messages (
    user_id INTEGER NOT NULL,
    message_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, message_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_saved_messages_user_created
    ON saved_messages(user_id, created_at DESC, message_id DESC);
`);
