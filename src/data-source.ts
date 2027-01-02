import { existsSync } from 'fs';
import { DataSource } from 'typeorm';
import { getDatabaseOptions } from './database.config';

// Used only by the migration commands in package.json. They run without NestJS,
// so .env must be loaded here.
if (existsSync('.env')) process.loadEnvFile('.env');

export default new DataSource(getDatabaseOptions());
