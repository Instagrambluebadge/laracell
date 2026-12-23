import 'dotenv/config';
import pg from 'pg';
import { INITIAL_COUNTRIES, INITIAL_SERVICES } from '../src/services/sms/catalogData.ts';
import { DEFAULT_SECURITY_SETTINGS, DEFAULT_PLATFORM_SETTINGS, ROLE_PERMISSION_MATRIX } from '../server/config/constants.ts';

const { Pool } = pg;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is required to run database seed.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Seed RBAC permissions matrix
    for (const [role, permissions] of Object.entries(ROLE_PERMISSION_MATRIX)) {
      for (const permission of permissions) {
        await client.query(
          `INSERT INTO role_permissions (role, permission) VALUES ($1::user_role, $2) ON CONFLICT (role, permission) DO NOTHING`,
          [role, permission]
        );
      }
    }

    // Seed Countries
    for (const c of INITIAL_COUNTRIES) {
      await client.query(
        `INSERT INTO countries (id, name, code, dial_code, flag, provider_code, base_price_cents, markup_percent, active, available_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.name, c.code, c.dialCode, c.flag, c.providerCode, Math.round(c.basePrice * 100), c.markupPercent, c.active, c.availableCount]
      );
    }

    // Seed Services
    for (const s of INITIAL_SERVICES) {
      await client.query(
        `INSERT INTO services (id, name, category, icon_key, base_price_cents, markup_percent, active, popular)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [s.id, s.name, s.category, s.iconKey, Math.round(s.basePrice * 100), s.markupPercent, s.active, Boolean(s.popular)]
      );
    }

    // Seed Platform & Security Settings (no credentials or demo users!)
    await client.query(
      `INSERT INTO platform_settings (key, value_json) VALUES ('platform', $1::jsonb) ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify(DEFAULT_PLATFORM_SETTINGS)]
    );
    await client.query(
      `INSERT INTO platform_settings (key, value_json) VALUES ('security', $1::jsonb) ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify(DEFAULT_SECURITY_SETTINGS)]
    );

    await client.query('COMMIT');
    console.log('Seed completed: RBAC permissions, countries, services, and default settings initialized.');
    console.log('No demo passwords or fake balances were seeded. Create the first SuperAdmin via /api/v1/auth/bootstrap-admin.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
