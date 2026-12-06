import {
  getLastDatabaseConfigError,
  getPgPool,
  verifyPostgresSchema,
} from '../server/supabase';
import { runFullSupabaseBootstrap } from '../server/migrate';

async function main() {
  const check = await verifyPostgresSchema();
  const pool = getPgPool();
  if (!pool || !check.connected) {
    console.error(
      'ERROR:',
      check.error || getLastDatabaseConfigError() || 'Unable to connect to PostgreSQL with DATABASE_URL.'
    );
    process.exit(1);
  }

  try {
    const summary = await runFullSupabaseBootstrap(pool);
    console.log('\nMigration Summary:');
    console.table(summary);
    console.log('\nSupabase migrations and idempotent data migration completed successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
