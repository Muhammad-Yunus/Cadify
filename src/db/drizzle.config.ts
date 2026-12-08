import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
const dbHost = process.env.DB_HOST || process.env.SQL_HOST;
const dbPort = Number(process.env.DB_PORT || 5432);
const dbName = process.env.DB_NAME || process.env.SQL_DB_NAME;
const dbUser = process.env.DB_USER || process.env.SQL_USER;
const dbPassword = process.env.DB_PASSWORD ?? process.env.SQL_PASSWORD;
const dbSsl = process.env.DB_SSL === 'true';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: connectionString
    ? { url: connectionString }
    : {
        host: dbHost || 'localhost',
        port: Number.isFinite(dbPort) ? dbPort : 5432,
        user: dbUser || 'postgres',
        password: dbPassword || '',
        database: dbName || 'cadify',
        ssl: dbSsl ? 'require' : false,
      },
  verbose: true,
});
