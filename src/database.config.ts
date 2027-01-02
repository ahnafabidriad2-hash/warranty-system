import { join } from 'path';
import type { MysqlConnectionOptions } from 'typeorm/driver/mysql/MysqlConnectionOptions';

// One set of database settings, used by the app (app.module.ts)
// and by the migration commands (data-source.ts).
export function getDatabaseOptions(
  env: NodeJS.ProcessEnv = process.env,
): MysqlConnectionOptions {
  return {
    type: 'mysql',
    host: env.DB_HOST,
    port: Number(env.DB_PORT ?? 3306),
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    charset: 'utf8mb4',
    ssl: getSslOptions(env),
    entities: [join(__dirname, '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // Tables change only through the files in src/migrations.
    synchronize: false,
  };
}

// DB_SSL=true encrypts the connection and checks the server's certificate.
// DB_SSL_CA is only for hosts that give their own CA certificate.
function getSslOptions(env: NodeJS.ProcessEnv) {
  if (env.DB_SSL !== 'true') return undefined;
  return {
    rejectUnauthorized: true,
    verifyIdentity: true,
    // Some hosts save the line breaks of a certificate as the two characters \n
    ca: env.DB_SSL_CA?.replace(/\\n/g, '\n') || undefined,
  };
}
