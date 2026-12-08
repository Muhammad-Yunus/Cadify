import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
const sqlHost = process.env.SQL_HOST;
const sqlUser = process.env.SQL_USER;
const sqlPassword = process.env.SQL_PASSWORD;
const sqlDbName = process.env.SQL_DB_NAME;

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: connectionString
    ? { url: connectionString }
    : {
        host: sqlHost || 'localhost',
        user: sqlUser || 'postgres',
        password: sqlPassword || '',
        database: sqlDbName || 'cadify',
        ssl: false,
      },
  verbose: true,
});
