import "dotenv/config";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Database from "better-sqlite3";

const __filename = fileURLToPath(import.meta.url);
const projectDir = path.join(path.dirname(__filename), "..");
const databaseDir = path.join(projectDir, "data");
const databasePath = process.env.DATABASE_PATH || path.join(databaseDir, "persona.sqlite");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    persona_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    persona_id TEXT NOT NULL,
    content TEXT NOT NULL,
    source_message_id INTEGER REFERENCES messages(id) ON DELETE SET NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_conversations_user_updated
    ON conversations(user_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
    ON messages(conversation_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_memories_user_persona_active
    ON memories(user_id, persona_id, active, updated_at DESC);
`);

const now = () => new Date().toISOString();

export function ensureUser(userId) {
  db.prepare("INSERT OR IGNORE INTO users (id, created_at) VALUES (?, ?)").run(userId, now());
}

export function createConversation({ userId, personaId }) {
  const conversationId = crypto.randomUUID();
  const timestamp = now();

  db.prepare(`
    INSERT INTO conversations (id, user_id, persona_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(conversationId, userId, personaId, timestamp, timestamp);

  return conversationId;
}

export function getConversation(conversationId, userId) {
  return db.prepare(`
    SELECT id, user_id, persona_id, created_at, updated_at
    FROM conversations
    WHERE id = ? AND user_id = ?
  `).get(conversationId, userId);
}

export function addMessage({ conversationId, role, content }) {
  const timestamp = now();
  const result = db.prepare(`
    INSERT INTO messages (conversation_id, role, content, created_at)
    VALUES (?, ?, ?, ?)
  `).run(conversationId, role, content, timestamp);

  db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?").run(timestamp, conversationId);
  return { id: Number(result.lastInsertRowid), createdAt: timestamp };
}

export function getRecentMessages(conversationId, limit = 12) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 12, 30));
  return db.prepare(`
    SELECT role, content, created_at AS createdAt
    FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at DESC, id DESC
    LIMIT ${safeLimit}
  `).all(conversationId).reverse();
}

export function getAllMessages(conversationId) {
  return db.prepare(`
    SELECT id, role, content, created_at AS createdAt
    FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at ASC, id ASC
  `).all(conversationId);
}

export function getMemories({ userId, personaId, limit = 20 }) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
  return db.prepare(`
    SELECT id, content, created_at AS createdAt, updated_at AS updatedAt
    FROM memories
    WHERE user_id = ? AND persona_id = ? AND active = 1
    ORDER BY updated_at DESC, id DESC
    LIMIT ${safeLimit}
  `).all(userId, personaId);
}

export function addMemory({ userId, personaId, content, sourceMessageId }) {
  const timestamp = now();
  const existing = db.prepare(`
    SELECT id
    FROM memories
    WHERE user_id = ? AND persona_id = ? AND content = ? AND active = 1
  `).get(userId, personaId, content);

  if (existing) return existing.id;

  const result = db.prepare(`
    INSERT INTO memories
      (user_id, persona_id, content, source_message_id, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `).run(userId, personaId, content, sourceMessageId ?? null, timestamp, timestamp);

  return Number(result.lastInsertRowid);
}
