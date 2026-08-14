import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://apex:apex@localhost:5432/apex',
  },
  // PostGIS owns these — never let drizzle-kit try to manage them.
  extensionsFilters: ['postgis'],
  tablesFilter: ['!spatial_ref_sys', '!geography_columns', '!geometry_columns'],
});
