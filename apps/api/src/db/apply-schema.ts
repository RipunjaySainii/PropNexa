import * as fs from 'node:fs';
import * as path from 'node:path';
import { Client } from 'pg';
import { getEnv } from '../config/env';

async function main() {
  const env = getEnv();
  const schemaPath = path.resolve(__dirname, '../../../../db/schema.sql');
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Canonical schema not found at ${schemaPath}`);
  }
  const ddl = fs.readFileSync(schemaPath, 'utf8');

  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    console.log(`Applying ${schemaPath} ...`);
    await client.query(ddl);
    console.log('Schema applied cleanly.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Failed to apply schema:', err);
  process.exit(1);
});
