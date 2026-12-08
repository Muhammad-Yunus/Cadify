import fs from 'fs';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import * as schema from './schema.ts';

export type AppDb = NodePgDatabase<typeof schema>;

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
  var _cadifyDb: AppDb | undefined;
  var _dbInitPromise: Promise<void> | undefined;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  unit TEXT NOT NULL,
  document JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_files (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  file_kind TEXT NOT NULL,
  storage_backend TEXT NOT NULL,
  object_key TEXT NOT NULL,
  bucket TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_messages (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_snapshots (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  document JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`;

function createDbInstance(): { db: AppDb; driver: 'pg' | 'pglite' } {
  if (global._cadifyDb) {
    return {
      db: global._cadifyDb,
      driver: global._postgresPool ? 'pg' : 'pglite',
    };
  }

  const dbHost = process.env.DB_HOST || process.env.SQL_HOST;
  const dbPort = Number(process.env.DB_PORT || 5432);
  const dbName = process.env.DB_NAME || process.env.SQL_DB_NAME;
  const dbUser = process.env.DB_USER || process.env.SQL_USER;
  const dbPassword = process.env.DB_PASSWORD ?? process.env.SQL_PASSWORD;
  const dbSsl = process.env.DB_SSL === 'true';

  const hasExternalPg =
    Boolean(process.env.DATABASE_URL) ||
    Boolean(dbHost && dbUser && dbName);

  if (hasExternalPg) {
    if (!global._postgresPool) {
      global._postgresPool = process.env.DATABASE_URL
        ? new Pool({
            connectionString: process.env.DATABASE_URL,
            ssl: dbSsl ? { rejectUnauthorized: false } : undefined,
            max: 10,
            connectionTimeoutMillis: 15000,
          })
        : new Pool({
            host: dbHost,
            port: Number.isFinite(dbPort) ? dbPort : 5432,
            user: dbUser,
            password: dbPassword,
            database: dbName,
            ssl: dbSsl ? { rejectUnauthorized: false } : undefined,
            max: 10,
            connectionTimeoutMillis: 15000,
          });

      global._postgresPool.on('error', (err) => {
        console.error('Unexpected error on idle PostgreSQL pool client:', err);
      });
    }

    global._cadifyDb = drizzleNodePg(global._postgresPool, { schema });
    return { db: global._cadifyDb, driver: 'pg' };
  }

  const pgDataDir = path.resolve(process.cwd(), 'data', 'pgdata');
  fs.mkdirSync(pgDataDir, { recursive: true });
  const stalePidFile = path.join(pgDataDir, 'postmaster.pid');
  if (fs.existsSync(stalePidFile)) {
    try {
      fs.unlinkSync(stalePidFile);
    } catch {
      // ignore
    }
  }

  if (!global._pgliteClient) {
    try {
      global._pgliteClient = new PGlite(pgDataDir);
    } catch (err) {
      console.warn('[Cadify DB] PGlite directory corrupted after unclean shutdown, recreating:', err);
      fs.rmSync(pgDataDir, { recursive: true, force: true });
      fs.mkdirSync(pgDataDir, { recursive: true });
      global._pgliteClient = new PGlite(pgDataDir);
    }

    const closePglite = () => {
      global._pgliteClient?.close().catch(() => {});
    };
    process.once('SIGTERM', closePglite);
    process.once('SIGINT', closePglite);
  }
  global._cadifyDb = drizzlePglite(global._pgliteClient, { schema }) as unknown as AppDb;
  return { db: global._cadifyDb, driver: 'pglite' };
}

const instance = createDbInstance();
export const db = instance.db;
export const dbDriver = instance.driver;

export async function ensureDatabaseSchema(): Promise<void> {
  if (!global._dbInitPromise) {
    global._dbInitPromise = (async () => {
      if (global._postgresPool) {
        await global._postgresPool.query(SCHEMA_SQL);
      } else if (global._pgliteClient) {
        await global._pgliteClient.exec(SCHEMA_SQL);
      }
    })();
  }
  return global._dbInitPromise;
}
