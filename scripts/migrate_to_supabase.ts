import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import { createClient } from '@supabase/supabase-js';
import { PERMISSION_DEFINITIONS, DEFAULT_SYSTEM_ROLES } from '../src/constants/rolesAndPermissions';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_FILE = path.resolve(ROOT_DIR, 'data/darx_db.json');
const BACKUP_DIR = path.resolve(ROOT_DIR, 'data/backups');
const MIGRATIONS_DIR = path.resolve(ROOT_DIR, 'supabase/migrations');

interface MigrationStats {
  identified: number;
  migrated: number;
  skipped: number;
  duplicatesDetected: number;
  errors: string[];
}

async function runSqlMigrations(pool: Pool) {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  console.log(`\n[1/4] Checking ${files.length} SQL migration file(s) in supabase/migrations/ ...`);

  for (const file of files) {
    const version = file.split('_')[0];
    const fullPath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(fullPath, 'utf-8');
    const checksum = crypto.createHash('sha256').update(sql).digest('hex').slice(0, 16);

    let alreadyApplied = false;
    try {
      const check = await pool.query(
        `SELECT version FROM public.darx_migration_history WHERE version = $1`,
        [version]
      );
      alreadyApplied = check.rowCount !== null && check.rowCount > 0;
    } catch {
      alreadyApplied = false;
    }

    if (alreadyApplied) {
      console.log(`  - [SKIP] Migration ${file} (already recorded)`);
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        `INSERT INTO public.darx_migration_history (version, name, checksum)
         VALUES ($1, $2, $3)
         ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum`,
        [version, file, checksum]
      );
      await client.query('COMMIT');
      console.log(`  - [APPLIED] ${file} (checksum: ${checksum})`);
    } catch (err: any) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
}

async function seedPermissionsAndRolePermissions(pool: Pool) {
  console.log('\n[2/4] Synchronizing permissions and role_permissions...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of PERMISSION_DEFINITIONS) {
      await client.query(
        `INSERT INTO public.permissions (code, category, category_label, label, description)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (code) DO UPDATE SET
           category = EXCLUDED.category,
           category_label = EXCLUDED.category_label,
           label = EXCLUDED.label,
           description = EXCLUDED.description`,
        [p.id, p.category, p.categoryLabel, p.label, p.description]
      );
    }

    const permRows = await client.query(`SELECT id, code FROM public.permissions`);
    const permMap = new Map<string, string>(permRows.rows.map((r: any) => [r.code, r.id]));

    const roleRows = await client.query(`SELECT id, slug FROM public.roles`);
    const roleMap = new Map<string, string>(roleRows.rows.map((r: any) => [r.slug, r.id]));

    for (const role of DEFAULT_SYSTEM_ROLES) {
      const roleId = roleMap.get(role.id);
      if (!roleId) continue;
      for (const permCode of role.permissions) {
        const permId = permMap.get(permCode);
        if (!permId) continue;
        await client.query(
          `INSERT INTO public.role_permissions (role_id, permission_id)
           VALUES ($1, $2)
           ON CONFLICT (role_id, permission_id) DO NOTHING`,
          [roleId, permId]
        );
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function migrateJsonRecords(pool: Pool) {
  if (!fs.existsSync(DB_FILE)) {
    throw new Error(`JSON database file not found at ${DB_FILE}`);
  }

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(BACKUP_DIR, `darx_db.pre_supabase_migration.${stamp}.json`);
  fs.copyFileSync(DB_FILE, backupFile);
  console.log(`\n[3/4] Backup created: ${backupFile}`);

  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  const summary: Record<string, MigrationStats> = {};
  const initStats = (name: string) => {
    summary[name] = { identified: 0, migrated: 0, skipped: 0, duplicatesDetected: 0, errors: [] };
    return summary[name];
  };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Company Settings
    const setStats = initStats('company_settings');
    setStats.identified = 1;
    const s = db.settings || {};
    await client.query(
      `INSERT INTO public.company_settings (
        id, company_name, tagline, motto, corporate_statement, brand_statement,
        location, address, website, email, phone_numbers, founder, founder_title,
        logo_url, logo_is_custom, supported_currencies, exchange_rates,
        receipt_prefix, receipt_number_sequence, receipt_terms, default_currency,
        tax_rate_percent, signature_title, signature_image
      ) VALUES (
        1, $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10::jsonb, $11, $12,
        $13, $14, $15::jsonb, $16::jsonb,
        $17, $18, $19, $20,
        $21, $22, $23
      )
      ON CONFLICT (id) DO UPDATE SET
        company_name = EXCLUDED.company_name,
        tagline = EXCLUDED.tagline,
        motto = EXCLUDED.motto,
        corporate_statement = EXCLUDED.corporate_statement,
        brand_statement = EXCLUDED.brand_statement,
        location = EXCLUDED.location,
        address = EXCLUDED.address,
        website = EXCLUDED.website,
        email = EXCLUDED.email,
        phone_numbers = EXCLUDED.phone_numbers,
        founder = EXCLUDED.founder,
        logo_url = CASE WHEN EXCLUDED.logo_url <> '' THEN EXCLUDED.logo_url ELSE public.company_settings.logo_url END,
        logo_is_custom = EXCLUDED.logo_is_custom,
        supported_currencies = EXCLUDED.supported_currencies,
        exchange_rates = EXCLUDED.exchange_rates,
        receipt_prefix = EXCLUDED.receipt_prefix,
        receipt_number_sequence = GREATEST(public.company_settings.receipt_number_sequence, EXCLUDED.receipt_number_sequence),
        receipt_terms = EXCLUDED.receipt_terms,
        default_currency = EXCLUDED.default_currency,
        tax_rate_percent = EXCLUDED.tax_rate_percent,
        signature_title = EXCLUDED.signature_title,
        signature_image = EXCLUDED.signature_image`,
      [
        s.companyName || 'D.A ROYAL XPRESS',
        s.tagline || 'DESIGN • BRAND • PRINT • INNOVATE',
        s.motto || 'Learn • Build • Innovate',
        s.corporateStatement || '',
        s.brandStatement || '',
        s.location || 'Accra – Abeka, Ghana',
        s.address || 'Accra – Abeka, Greater Accra Region, Ghana',
        s.website || 'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
        s.email || 'amponsahd9@gmail.com',
        JSON.stringify(s.phoneNumbers || ['+233 24 592 9496']),
        s.founder || 'Amponsah Dennis, MIT',
        s.founderTitle || 'Founder & Lead AI Trainer',
        s.logoUrl || '',
        Boolean(s.logoIsCustom),
        JSON.stringify(s.supportedCurrencies || ['GHS', 'USD', 'GBP', 'EUR', 'NGN']),
        JSON.stringify(s.exchangeRates || { GHS: 1, USD: 15.5, GBP: 19.8, EUR: 16.7, NGN: 0.01 }),
        s.receiptPrefix || 'DARX-REC',
        Number(s.receiptNumberSequence || 1001),
        s.receiptTerms || '',
        s.defaultCurrency || 'GHS',
        Number(s.taxRatePercent || 0),
        s.signatureTitle || 'Founder & Lead AI Trainer',
        s.signatureImage || '',
      ]
    );
    setStats.migrated = 1;

    // 2. Custom Roles
    const roleStats = initStats('roles');
    const permRes = await client.query(`SELECT id, code FROM public.permissions`);
    const permMap = new Map<string, string>(permRes.rows.map((r: any) => [r.code, r.id]));
    for (const r of db.roles || []) {
      roleStats.identified++;
      const res = await client.query(
        `INSERT INTO public.roles (slug, name, description, category, is_system, active, color_badge, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()), COALESCE($9::timestamptz, NOW()))
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          r.id,
          r.name,
          r.description || '',
          r.category || 'Custom',
          Boolean(r.isSystem),
          r.active !== false,
          r.colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
          r.createdAt || null,
          r.updatedAt || null,
        ]
      );
      if (res.rowCount && res.rowCount > 0) {
        roleStats.migrated++;
        const roleId = res.rows[0].id;
        for (const pCode of r.permissions || []) {
          const pId = permMap.get(pCode);
          if (pId) {
            await client.query(
              `INSERT INTO public.role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
              [roleId, pId]
            );
          }
        }
      } else {
        roleStats.skipped++;
      }
    }

    // Load role map
    const allRolesRes = await client.query(`SELECT id, slug FROM public.roles`);
    const roleIdBySlug = new Map<string, string>(allRolesRes.rows.map((r: any) => [r.slug, r.id]));
    const fallbackStaffRoleId = roleIdBySlug.get('staff') || allRolesRes.rows[0].id;

    // 3. Profiles & Staff
    const userStats = initStats('profiles_and_staff');
    const profileIdByLegacy = new Map<string, string>();
    for (const u of db.users || []) {
      userStats.identified++;
      const profRes = await client.query(
        `INSERT INTO public.profiles (legacy_id, full_name, email, phone, active, created_at)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, NOW()))
         ON CONFLICT (legacy_id) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id, (xmax = 0) AS inserted`,
        [u.id, u.name, u.email.toLowerCase(), u.phone || '', u.active !== false, u.createdAt || null]
      );
      const profileId = profRes.rows[0].id;
      profileIdByLegacy.set(u.id, profileId);

      const roleId = roleIdBySlug.get(u.role) || fallbackStaffRoleId;
      await client.query(
        `INSERT INTO public.staff (profile_id, role_id, legacy_user_id, custom_permissions, active, created_at)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, NOW()))
         ON CONFLICT (profile_id) DO NOTHING`,
        [profileId, roleId, u.id, u.customPermissions || [], u.active !== false, u.createdAt || null]
      );

      if (profRes.rows[0].inserted) userStats.migrated++;
      else userStats.skipped++;
    }

    // 4. Customers (detect duplicates by normalized phone/name without losing linked IDs)
    const custStats = initStats('customers');
    const customerIdByLegacy = new Map<string, string>();
    const seenCustomerKeys = new Set<string>();
    for (const c of db.customers || []) {
      custStats.identified++;
      const dupKey = `${(c.name || '').trim().toLowerCase()}|${(c.phone || '').replace(/[\s-]/g, '')}`;
      if (seenCustomerKeys.has(dupKey)) {
        custStats.duplicatesDetected++;
      }
      seenCustomerKeys.add(dupKey);

      const custRes = await client.query(
        `INSERT INTO public.customers (
          legacy_id, name, phone, email, address, category, notes,
          is_archived, archived_at, archived_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10, COALESCE($11::timestamptz, NOW()), COALESCE($12::timestamptz, NOW()))
        ON CONFLICT (legacy_id) DO UPDATE SET name = EXCLUDED.name
        RETURNING id, (xmax = 0) AS inserted`,
        [
          c.id,
          c.name,
          c.phone || '',
          c.email || '',
          c.address || 'Accra, Ghana',
          c.category || 'Corporate',
          c.notes || '',
          Boolean(c.isArchived),
          c.archivedAt || null,
          c.archivedBy || null,
          c.createdAt || null,
          c.updatedAt || null,
        ]
      );
      customerIdByLegacy.set(c.id, custRes.rows[0].id);
      if (custRes.rows[0].inserted) custStats.migrated++;
      else custStats.skipped++;
    }

    // 5. Products & Services
    const prodStats = initStats('products_services');
    const productIdByLegacy = new Map<string, string>();
    for (const p of db.products || []) {
      prodStats.identified++;
      const res = await client.query(
        `INSERT INTO public.products_services (
          legacy_id, name, description, category, unit_price, currency, unit, cost_price, active, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10::timestamptz, NOW()))
        ON CONFLICT (legacy_id) DO UPDATE SET name = EXCLUDED.name
        RETURNING id, (xmax = 0) AS inserted`,
        [
          p.id,
          p.name,
          p.description || '',
          p.category || 'Custom Services',
          Number(p.unitPrice || 0),
          p.currency || 'GHS',
          p.unit || 'Unit',
          p.costPrice !== undefined && p.costPrice !== null ? Number(p.costPrice) : null,
          p.active !== false,
          p.createdAt || null,
        ]
      );
      productIdByLegacy.set(p.id, res.rows[0].id);
      if (res.rows[0].inserted) prodStats.migrated++;
      else prodStats.skipped++;
    }

    // 6. Transactions, Service Orders & Order Items
    const txnStats = initStats('transactions');
    const txnIdByLegacy = new Map<string, string>();
    for (const t of db.transactions || []) {
      txnStats.identified++;
      const custUuid = customerIdByLegacy.get(t.customerId) || null;
      const staffUuid = profileIdByLegacy.get(t.staffId) || null;
      const txnRes = await client.query(
        `INSERT INTO public.transactions (
          legacy_id, reference, customer_id, customer_legacy_id, customer_name, customer_phone,
          customer_email, customer_address, transaction_date, currency, subtotal, discount_amount,
          tax_amount, grand_total, amount_paid, outstanding_balance, payment_status, order_status,
          notes, staff_id, staff_legacy_id, staff_name, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, COALESCE($9::date, CURRENT_DATE), $10, $11, $12,
          $13, $14, $15, $16, $17, $18,
          $19, $20, $21, $22, COALESCE($23::timestamptz, NOW()), COALESCE($24::timestamptz, NOW())
        )
        ON CONFLICT (reference) DO UPDATE SET updated_at = EXCLUDED.updated_at
        RETURNING id, (xmax = 0) AS inserted`,
        [
          t.id,
          t.reference,
          custUuid,
          t.customerId || '',
          t.customerName,
          t.customerPhone || '',
          t.customerEmail || '',
          t.customerAddress || '',
          t.transactionDate || null,
          t.currency || 'GHS',
          Number(t.subtotal || 0),
          Number(t.discountAmount || 0),
          Number(t.taxAmount || 0),
          Number(t.grandTotal || 0),
          Number(t.amountPaid || 0),
          Number(t.outstandingBalance || 0),
          t.paymentStatus || 'Unpaid',
          t.orderStatus || 'New',
          t.notes || '',
          staffUuid,
          t.staffId || '',
          t.staffName || '',
          t.createdAt || null,
          t.updatedAt || null,
        ]
      );
      const txnUuid = txnRes.rows[0].id;
      txnIdByLegacy.set(t.id, txnUuid);

      const soRes = await client.query(
        `INSERT INTO public.service_orders (transaction_id, order_reference, customer_id, order_status, assigned_staff_id, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (transaction_id) DO NOTHING
         RETURNING id`,
        [txnUuid, t.reference, custUuid, t.orderStatus || 'New', staffUuid, t.notes || '']
      );
      const serviceOrderId = soRes.rows[0]?.id || null;

      if (txnRes.rows[0].inserted) {
        txnStats.migrated++;
        for (const item of t.items || []) {
          await client.query(
            `INSERT INTO public.order_items (
              legacy_id, transaction_id, service_order_id, product_id, product_legacy_id,
              name, description, category, quantity, unit_price, line_total, currency, unit
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [
              item.id || null,
              txnUuid,
              serviceOrderId,
              productIdByLegacy.get(item.productId) || null,
              item.productId || '',
              item.name || 'Service Item',
              item.description || '',
              item.category || 'Custom Services',
              Math.max(1, Number(item.quantity || 1)),
              Number(item.unitPrice || 0),
              Number(item.lineTotal || 0),
              item.currency || t.currency || 'GHS',
              item.unit || 'Unit',
            ]
          );
        }
      } else {
        txnStats.skipped++;
      }
    }

    // 7. Receipts & Receipt Items
    const recStats = initStats('receipts');
    const recIdByLegacy = new Map<string, string>();
    for (const r of db.receipts || []) {
      recStats.identified++;
      const custLegacy = r.customerId || r.snapshot?.customer?.id || '';
      const custUuid = customerIdByLegacy.get(custLegacy) || null;
      const txnUuid = txnIdByLegacy.get(r.transactionId) || null;
      const staffUuid = profileIdByLegacy.get(r.staffId) || null;
      const amount = Number(r.amount ?? r.snapshot?.payment?.amountPaidThisReceipt ?? 0);
      const currency = r.currency || r.snapshot?.transaction?.currency || 'GHS';
      const balanceRemaining = Number(r.balanceRemaining ?? r.snapshot?.payment?.remainingBalance ?? 0);
      const payMethod = r.paymentMethod || r.snapshot?.payment?.paymentMethod || 'Cash';
      const payType = r.paymentType || r.snapshot?.payment?.paymentType || 'Full Payment';

      const recRes = await client.query(
        `INSERT INTO public.receipts (
          legacy_id, receipt_number, transaction_id, transaction_legacy_id, payment_legacy_id,
          customer_id, customer_legacy_id, amount, currency, payment_method, payment_type,
          balance_remaining, issue_date, staff_id, staff_legacy_id, staff_name, snapshot, notes,
          status, void_reason, voided_at, voided_by, cleared_from_view, is_archived,
          archived_at, archived_by, created_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10, $11,
          $12, COALESCE($13::timestamptz, NOW()), $14, $15, $16, $17::jsonb, $18,
          $19, $20, $21::timestamptz, $22, $23, $24,
          $25::timestamptz, $26, COALESCE($27::timestamptz, NOW())
        )
        ON CONFLICT (receipt_number) DO NOTHING
        RETURNING id`,
        [
          r.id,
          r.receiptNumber,
          txnUuid,
          r.transactionId || '',
          r.paymentId || '',
          custUuid,
          custLegacy,
          amount,
          currency,
          payMethod,
          payType,
          balanceRemaining,
          r.issueDate || r.createdAt || null,
          staffUuid,
          r.staffId || '',
          r.staffName || '',
          JSON.stringify(r.snapshot || {}),
          r.notes || '',
          r.status || 'Paid',
          r.voidReason || null,
          r.voidedAt || null,
          r.voidedBy || null,
          Boolean(r.clearedFromView),
          Boolean(r.isArchived),
          r.archivedAt || null,
          r.archivedBy || null,
          r.createdAt || null,
        ]
      );

      if (recRes.rowCount && recRes.rowCount > 0) {
        const recUuid = recRes.rows[0].id;
        recIdByLegacy.set(r.id, recUuid);
        recStats.migrated++;
        for (const item of r.snapshot?.transaction?.items || []) {
          await client.query(
            `INSERT INTO public.receipt_items (
              receipt_id, product_id, name, description, category, quantity, unit_price, line_total
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              recUuid,
              productIdByLegacy.get(item.productId) || null,
              item.name || 'Service',
              item.description || '',
              item.category || 'Custom Services',
              Math.max(1, Number(item.quantity || 1)),
              Number(item.unitPrice || 0),
              Number(item.lineTotal || 0),
            ]
          );
        }
      } else {
        const existing = await client.query(`SELECT id FROM public.receipts WHERE receipt_number = $1`, [r.receiptNumber]);
        if (existing.rows[0]) recIdByLegacy.set(r.id, existing.rows[0].id);
        recStats.skipped++;
      }
    }

    // 8. Payments
    const payStats = initStats('payments');
    for (const p of db.payments || []) {
      payStats.identified++;
      const payRes = await client.query(
        `INSERT INTO public.payments (
          legacy_id, transaction_id, transaction_legacy_id, transaction_reference,
          customer_id, customer_legacy_id, customer_name, receipt_id, receipt_number,
          amount, currency, payment_method, payment_type, reference_note,
          staff_id, staff_legacy_id, staff_name, created_at
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7, $8, $9,
          $10, $11, $12, $13, $14,
          $15, $16, $17, COALESCE($18::timestamptz, NOW())
        )
        ON CONFLICT (legacy_id) DO NOTHING
        RETURNING id`,
        [
          p.id,
          txnIdByLegacy.get(p.transactionId) || null,
          p.transactionId || '',
          p.transactionReference || '',
          customerIdByLegacy.get(p.customerId) || null,
          p.customerId || '',
          p.customerName || '',
          recIdByLegacy.get(p.receiptId) || null,
          p.receiptNumber || '',
          Math.max(0.01, Number(p.amount || 0.01)),
          p.currency || 'GHS',
          p.paymentMethod || 'Cash',
          p.paymentType || 'Full Payment',
          p.referenceNote || '',
          profileIdByLegacy.get(p.staffId) || null,
          p.staffId || '',
          p.staffName || '',
          p.createdAt || null,
        ]
      );
      if (payRes.rowCount && payRes.rowCount > 0) payStats.migrated++;
      else payStats.skipped++;
    }

    // 9. Delivery / Notification Logs
    const delStats = initStats('notification_logs');
    for (const d of db.deliveryLogs || []) {
      delStats.identified++;
      const res = await client.query(
        `INSERT INTO public.notification_logs (
          legacy_id, receipt_id, receipt_number, customer_id, customer_legacy_id,
          customer_name, recipient_contact, channel, export_format, status,
          message_text, provider_details, staff_id, staff_legacy_id, staff_name, created_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, COALESCE($16::timestamptz, NOW())
        )
        ON CONFLICT (legacy_id) DO NOTHING
        RETURNING id`,
        [
          d.id,
          recIdByLegacy.get(d.receiptId) || null,
          d.receiptNumber || '',
          customerIdByLegacy.get(d.customerId) || null,
          d.customerId || '',
          d.customerName || '',
          d.recipientContact || '',
          d.channel || 'Email',
          d.exportFormat || 'PDF',
          d.status || 'Prepared',
          d.messageText || '',
          d.providerDetails || '',
          profileIdByLegacy.get(d.staffId) || null,
          d.staffId || '',
          d.staffName || '',
          d.createdAt || null,
        ]
      );
      if (res.rowCount && res.rowCount > 0) delStats.migrated++;
      else delStats.skipped++;
    }

    // 10. Audit Logs
    const audStats = initStats('audit_logs');
    for (const a of db.auditLogs || []) {
      audStats.identified++;
      const res = await client.query(
        `INSERT INTO public.audit_logs (
          legacy_id, user_id, user_legacy_id, user_name, user_role, action, category,
          details, record_id, annotation, retention_tag, annotated_by, annotated_at, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13::timestamptz, COALESCE($14::timestamptz, NOW())
        )
        ON CONFLICT (legacy_id) DO NOTHING
        RETURNING id`,
        [
          a.id,
          profileIdByLegacy.get(a.userId) || null,
          a.userId || '',
          a.userName || 'System',
          a.userRole || 'admin',
          a.action,
          a.category || 'AUDIT',
          a.details || '',
          a.recordId || null,
          a.annotation || null,
          a.retentionTag || null,
          a.annotatedBy || null,
          a.annotatedAt || null,
          a.createdAt || null,
        ]
      );
      if (res.rowCount && res.rowCount > 0) audStats.migrated++;
      else audStats.skipped++;
    }

    await client.query('COMMIT');
    console.log('\n[4/4] Migration Summary:');
    console.table(summary);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function syncSupabaseAuthUsers(pool: Pool) {
  const url = process.env.SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    console.log('\n[Auth Sync] Skipped (SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not provided).');
    return;
  }
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { rows: profiles } = await pool.query(
    `SELECT id, email, full_name, auth_user_id FROM public.profiles WHERE active = TRUE`
  );
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const authByEmail = new Map<string, string>(
    (listed?.users || []).map((u) => [(u.email || '').toLowerCase(), u.id])
  );

  for (const prof of profiles) {
    if (prof.auth_user_id) continue;
    const existingAuthId = authByEmail.get(prof.email.toLowerCase());
    if (existingAuthId) {
      await pool.query(`UPDATE public.profiles SET auth_user_id = $1 WHERE id = $2`, [
        existingAuthId,
        prof.id,
      ]);
      console.log(`  - Linked existing Supabase Auth user for ${prof.email}`);
    }
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('ERROR: DATABASE_URL environment variable is required to run Supabase migrations.');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
  });

  try {
    await runSqlMigrations(pool);
    await seedPermissionsAndRolePermissions(pool);
    await migrateJsonRecords(pool);
    await syncSupabaseAuthUsers(pool);
    console.log('\nSupabase migrations and idempotent data migration completed successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
