import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Pool } from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKUP_DIR = path.resolve(ROOT_DIR, 'data', 'backups');

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

export function classifyCustomerRow(row: any): 'qa_test_artifact' | 'initial_demo_seed' | 'genuine_or_uncertain' {
  const name = String(row.name || '').trim();
  const email = String(row.email || '').trim().toLowerCase();
  const legacyId = String(row.legacy_id || '');
  if (
    /^Finance Client\b/i.test(name) ||
    email === 'evelyn@test.com' ||
    email === 'kojo@example.com' ||
    email.endsWith('@test.com') ||
    email.endsWith('@example.com') ||
    /^QA\b/i.test(name)
  ) {
    return 'qa_test_artifact';
  }
  if (/^cust_0[1-9]$|^cust_10$/i.test(legacyId)) {
    return 'initial_demo_seed';
  }
  return 'genuine_or_uncertain';
}

export function classifyProductRow(row: any): 'qa_test_artifact' | 'initial_demo_seed' | 'genuine_or_uncertain' {
  const name = String(row.name || '').trim();
  const legacyId = String(row.legacy_id || '');
  if (/^Custom Drone Mapping AI Model/i.test(name) || /^QA Test Service/i.test(name)) {
    return 'qa_test_artifact';
  }
  if (/^prd_/i.test(legacyId) && /^prd_0[1-9]$|^prd_1[0-5]$/.test(legacyId)) {
    return 'initial_demo_seed';
  }
  return 'genuine_or_uncertain';
}

export async function createLiveDatabaseBackupAndInventory(
  pool: Pool,
  inventoryFilename = 'live_inventory_report.json'
): Promise<{
  backupPath: string;
  inventoryPath: string;
}> {
  ensureBackupDir();
  const existingFiles = fs.readdirSync(BACKUP_DIR);
  const existingBackup = existingFiles.find((f) => f.startsWith('pre_cleanup_backup_') && f.endsWith('.json'));
  const inventoryPath = path.resolve(BACKUP_DIR, inventoryFilename);

  const [
    settingsRes,
    rolesRes,
    profilesRes,
    staffRes,
    customersRes,
    productsRes,
    txnsRes,
    serviceOrdersRes,
    orderItemsRes,
    paymentsRes,
    receiptsRes,
    receiptItemsRes,
    refundsRes,
    notifRes,
    accessReqRes,
    auditRes,
  ] = await Promise.all([
    pool.query(`SELECT * FROM public.company_settings`),
    pool.query(`SELECT id, slug, name, category, is_system, active, created_at FROM public.roles ORDER BY created_at ASC`),
    pool.query(`SELECT id, legacy_id, (auth_user_id IS NOT NULL) AS has_auth_account, full_name, email, phone, active, created_at FROM public.profiles ORDER BY created_at ASC`),
    pool.query(`SELECT id, profile_id, role_id, legacy_user_id, department, active, created_at FROM public.staff ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.customers ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.products_services ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.transactions ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.service_orders ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.order_items ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.payments ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.receipts ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.receipt_items ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.refunds ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.notification_logs ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.staff_access_requests ORDER BY created_at ASC`),
    pool.query(`SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 600`),
  ]);

  const backupPath = existingBackup
    ? path.resolve(BACKUP_DIR, existingBackup)
    : path.resolve(BACKUP_DIR, `pre_cleanup_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`);

  if (!existingBackup) {
    const fullBackup = {
      exportedAt: new Date().toISOString(),
      source: 'live_postgresql',
      counts: {
        company_settings: settingsRes.rows.length,
        roles: rolesRes.rows.length,
        profiles: profilesRes.rows.length,
        staff: staffRes.rows.length,
        customers: customersRes.rows.length,
        products_services: productsRes.rows.length,
        transactions: txnsRes.rows.length,
        service_orders: serviceOrdersRes.rows.length,
        order_items: orderItemsRes.rows.length,
        payments: paymentsRes.rows.length,
        receipts: receiptsRes.rows.length,
        receipt_items: receiptItemsRes.rows.length,
        refunds: refundsRes.rows.length,
        notification_logs: notifRes.rows.length,
        staff_access_requests: accessReqRes.rows.length,
        audit_logs: auditRes.rows.length,
      },
      data: {
        company_settings: settingsRes.rows,
        roles: rolesRes.rows,
        profiles: profilesRes.rows,
        staff: staffRes.rows,
        customers: customersRes.rows,
        products_services: productsRes.rows,
        transactions: txnsRes.rows,
        service_orders: serviceOrdersRes.rows,
        order_items: orderItemsRes.rows,
        payments: paymentsRes.rows,
        receipts: receiptsRes.rows,
        receipt_items: receiptItemsRes.rows,
        refunds: refundsRes.rows,
        notification_logs: notifRes.rows,
        staff_access_requests: accessReqRes.rows,
        audit_logs: auditRes.rows,
      },
    };
    fs.writeFileSync(backupPath, JSON.stringify(fullBackup, null, 2), 'utf-8');
  }

  const inventory = {
    generatedAt: new Date().toISOString(),
    backupFile: path.basename(backupPath),
    counts: {
      profiles: profilesRes.rows.length,
      staff: staffRes.rows.length,
      customers: customersRes.rows.length,
      products_services: productsRes.rows.length,
      transactions: txnsRes.rows.length,
      payments: paymentsRes.rows.length,
      receipts: receiptsRes.rows.length,
      notification_logs: notifRes.rows.length,
      audit_logs: auditRes.rows.length,
      receipt_number_sequence: settingsRes.rows[0]?.receipt_number_sequence,
    },
    profiles: profilesRes.rows.map((p) => ({
      id: p.id,
      legacy_id: p.legacy_id,
      full_name: p.full_name,
      email: p.email,
      has_auth_account: p.has_auth_account,
      active: p.active,
    })),
    customers: customersRes.rows.map((c) => ({
      id: c.id,
      legacy_id: c.legacy_id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      classification: classifyCustomerRow(c),
      created_at: c.created_at,
    })),
    products_services: productsRes.rows.map((p) => ({
      id: p.id,
      legacy_id: p.legacy_id,
      name: p.name,
      category: p.category,
      unit_price: p.unit_price,
      currency: p.currency,
      classification: classifyProductRow(p),
      created_at: p.created_at,
    })),
    transactions: txnsRes.rows.map((t) => ({
      id: t.id,
      legacy_id: t.legacy_id,
      reference: t.reference,
      customer_id: t.customer_id,
      customer_legacy_id: t.customer_legacy_id,
      customer_name: t.customer_name,
      transaction_date: t.transaction_date,
      grand_total: t.grand_total,
      amount_paid: t.amount_paid,
      outstanding_balance: t.outstanding_balance,
      payment_status: t.payment_status,
      is_cleared: t.is_cleared,
      created_at: t.created_at,
    })),
    payments: paymentsRes.rows.map((p) => ({
      id: p.id,
      legacy_id: p.legacy_id,
      transaction_id: p.transaction_id,
      transaction_legacy_id: p.transaction_legacy_id,
      transaction_reference: p.transaction_reference,
      customer_id: p.customer_id,
      customer_legacy_id: p.customer_legacy_id,
      customer_name: p.customer_name,
      receipt_id: p.receipt_id,
      receipt_number: p.receipt_number,
      amount: p.amount,
      currency: p.currency,
      payment_type: p.payment_type,
      created_at: p.created_at,
    })),
    receipts: receiptsRes.rows.map((r) => ({
      id: r.id,
      legacy_id: r.legacy_id,
      receipt_number: r.receipt_number,
      transaction_id: r.transaction_id,
      transaction_legacy_id: r.transaction_legacy_id,
      payment_legacy_id: r.payment_legacy_id,
      customer_id: r.customer_id,
      customer_name: r.snapshot?.customer?.name || '',
      snapshot_txn_date: r.snapshot?.transaction?.transactionDate || '',
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      issue_date: r.issue_date,
      cleared_from_view: r.cleared_from_view,
      created_at: r.created_at,
    })),
    notification_logs: notifRes.rows.map((n) => ({
      id: n.id,
      legacy_id: n.legacy_id,
      receipt_number: n.receipt_number,
      customer_name: n.customer_name,
      channel: n.channel,
      created_at: n.created_at,
    })),
  };

  fs.writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2), 'utf-8');
  return { backupPath, inventoryPath };
}

export interface CleanupSummary {
  alreadyCleaned: boolean;
  deleted: {
    notification_logs: number;
    refunds: number;
    receipt_items: number;
    payments: number;
    receipts: number;
    order_items: number;
    service_orders: number;
    transactions: number;
    products_services: number;
    customers: number;
    audit_logs: number;
  };
  nextReceiptSequence: number;
}

/**
 * Surgically removes ONLY confirmed synthetic QA test records created by qa_test_suite.mjs.
 * Preserves:
 * - Primary administrator profile (amponsahd9@gmail.com) & all staff profiles
 * - Real customer/user-created transactions (e.g., txn_1796568361982 "amponsah dennis")
 * - Initial catalogue services (prd_course_*, prd_03..prd_13)
 * - Initial demo seed customers/receipts (cust_01..04, rec_01..05) — flagged for admin review
 */
export async function cleanupVerifiedTestRecords(pool: Pool): Promise<CleanupSummary> {
  // Ensure pre-cleanup backup exists before any deletion
  await createLiveDatabaseBackupAndInventory(pool, 'live_inventory_report.json');

  const alreadyRes = await pool.query(
    `SELECT 1 FROM public.audit_logs WHERE action = 'SYSTEM_TEST_DATA_CLEANUP' LIMIT 1`
  );
  if (alreadyRes.rowCount && alreadyRes.rowCount > 0) {
    const seqRes = await pool.query(`SELECT receipt_number_sequence FROM public.company_settings WHERE id = 1`);
    return {
      alreadyCleaned: true,
      deleted: {
        notification_logs: 0,
        refunds: 0,
        receipt_items: 0,
        payments: 0,
        receipts: 0,
        order_items: 0,
        service_orders: 0,
        transactions: 0,
        products_services: 0,
        customers: 0,
        audit_logs: 0,
      },
      nextReceiptSequence: Number(seqRes.rows[0]?.receipt_number_sequence || 1006),
    };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Identify exact synthetic QA customers
    const qaCustRes = await client.query<{ id: string; legacy_id: string | null }>(
      `SELECT id, legacy_id FROM public.customers
       WHERE name ~* '^Finance Client\\s+[0-9]+'
          OR LOWER(email) IN ('evelyn@test.com', 'kojo@example.com')
          OR LOWER(email) ~* '^client[0-9]+@test\\.com$'`
    );
    const qaCustIds = qaCustRes.rows.map((r) => r.id);

    // 2. Identify exact synthetic QA product
    const qaProdRes = await client.query<{ id: string; legacy_id: string | null }>(
      `SELECT id, legacy_id FROM public.products_services
       WHERE name = 'Custom Drone Mapping AI Model'
          OR legacy_id = 'prd_1793799103323_0'`
    );
    const qaProdIds = qaProdRes.rows.map((r) => r.id);

    // 3. Identify exact synthetic QA transactions (explicitly excludes real user transactions)
    const qaTxnRes = await client.query<{ id: string; legacy_id: string | null }>(
      `SELECT id, legacy_id FROM public.transactions
       WHERE customer_id = ANY($1::uuid[])
          OR customer_name ~* '^Finance Client\\s+[0-9]+'` ,
      [qaCustIds]
    );
    const qaTxnIds = qaTxnRes.rows.map((r) => r.id);

    // 4. Identify exact synthetic QA payments (Kojo Antwi / Finance Client * / QA customers)
    const qaPayRes = await client.query<{ id: string; legacy_id: string | null; receipt_id: string | null }>(
      `SELECT id, legacy_id, receipt_id FROM public.payments
       WHERE customer_id = ANY($1::uuid[])
          OR transaction_id = ANY($2::uuid[])
          OR customer_name = 'Kojo Antwi'
          OR customer_name ~* '^Finance Client\\s+[0-9]+'`,
      [qaCustIds, qaTxnIds]
    );
    const qaPayIds = qaPayRes.rows.map((r) => r.id);
    const qaPayLegacyIds = qaPayRes.rows.map((r) => r.legacy_id).filter((v): v is string => Boolean(v));
    const qaLinkedReceiptIds = qaPayRes.rows.map((r) => r.receipt_id).filter((v): v is string => Boolean(v));

    // 5. Identify exact synthetic QA receipts
    const qaRecRes = await client.query<{ id: string; legacy_id: string | null }>(
      `SELECT id, legacy_id FROM public.receipts
       WHERE id = ANY($1::uuid[])
          OR customer_id = ANY($2::uuid[])
          OR transaction_id = ANY($3::uuid[])
          OR payment_legacy_id = ANY($4::text[])
          OR (snapshot->'customer'->>'name') = 'Kojo Antwi'
          OR (snapshot->'customer'->>'name') ~* '^Finance Client\\s+[0-9]+'`,
      [qaLinkedReceiptIds, qaCustIds, qaTxnIds, qaPayLegacyIds]
    );
    const qaRecIds = qaRecRes.rows.map((r) => r.id);

    const legacyIdsToScrub = [
      ...qaCustRes.rows.map((r) => r.legacy_id),
      ...qaProdRes.rows.map((r) => r.legacy_id),
      ...qaTxnRes.rows.map((r) => r.legacy_id),
      ...qaPayLegacyIds,
      ...qaRecRes.rows.map((r) => r.legacy_id),
    ].filter((v): v is string => Boolean(v));

    // Execute deletions in strict FK order
    const delNotif = await client.query(
      `DELETE FROM public.notification_logs
       WHERE receipt_id = ANY($1::uuid[])
          OR customer_id = ANY($2::uuid[])
          OR customer_name = 'Kojo Antwi'
          OR customer_name ~* '^Finance Client\\s+[0-9]+'`,
      [qaRecIds, qaCustIds]
    );

    const delRefunds = await client.query(
      `DELETE FROM public.refunds
       WHERE payment_id = ANY($1::uuid[])
          OR receipt_id = ANY($2::uuid[])
          OR transaction_id = ANY($3::uuid[])`,
      [qaPayIds, qaRecIds, qaTxnIds]
    );

    const delRecItems = await client.query(
      `DELETE FROM public.receipt_items WHERE receipt_id = ANY($1::uuid[])`,
      [qaRecIds]
    );

    // Clear receipts.payment_id FK before deleting payments, then delete payments, then receipts
    await client.query(
      `UPDATE public.receipts SET payment_id = NULL WHERE id = ANY($1::uuid[])`,
      [qaRecIds]
    );

    const delPayments = await client.query(
      `DELETE FROM public.payments WHERE id = ANY($1::uuid[])`,
      [qaPayIds]
    );

    const delReceipts = await client.query(
      `DELETE FROM public.receipts WHERE id = ANY($1::uuid[])`,
      [qaRecIds]
    );

    const delOrderItems = await client.query(
      `DELETE FROM public.order_items WHERE transaction_id = ANY($1::uuid[])`,
      [qaTxnIds]
    );

    const delServiceOrders = await client.query(
      `DELETE FROM public.service_orders WHERE transaction_id = ANY($1::uuid[])`,
      [qaTxnIds]
    );

    const delTxns = await client.query(
      `DELETE FROM public.transactions WHERE id = ANY($1::uuid[])`,
      [qaTxnIds]
    );

    const delProds = await client.query(
      `DELETE FROM public.products_services WHERE id = ANY($1::uuid[])`,
      [qaProdIds]
    );

    const delCusts = await client.query(
      `DELETE FROM public.customers WHERE id = ANY($1::uuid[])`,
      [qaCustIds]
    );

    const delAudits = await client.query(
      `DELETE FROM public.audit_logs
       WHERE record_id = ANY($1::text[])
          OR details ILIKE '%Kojo Antwi%'
          OR details ILIKE '%Finance Client %'
          OR details ILIKE '%Evelyn Addo%'
          OR details ILIKE '%Custom Drone Mapping AI Model%'`,
      [legacyIdsToScrub]
    );

    // Recalculate receipt_number_sequence cleanly above remaining receipts
    const maxSeqRes = await client.query<{ max_seq: string | null }>(
      `SELECT MAX(CAST(SUBSTRING(receipt_number FROM '([0-9]+)$') AS INTEGER))::text AS max_seq
       FROM public.receipts
       WHERE receipt_number ~ '[0-9]+$'`
    );
    const maxSeq = Number(maxSeqRes.rows[0]?.max_seq || 1000);
    const nextReceiptSequence = Math.max(1001, maxSeq + 1);
    await client.query(
      `UPDATE public.company_settings SET receipt_number_sequence = $1 WHERE id = 1`,
      [nextReceiptSequence]
    );

    const deleted = {
      notification_logs: delNotif.rowCount || 0,
      refunds: delRefunds.rowCount || 0,
      receipt_items: delRecItems.rowCount || 0,
      payments: delPayments.rowCount || 0,
      receipts: delReceipts.rowCount || 0,
      order_items: delOrderItems.rowCount || 0,
      service_orders: delServiceOrders.rowCount || 0,
      transactions: delTxns.rowCount || 0,
      products_services: delProds.rowCount || 0,
      customers: delCusts.rowCount || 0,
      audit_logs: delAudits.rowCount || 0,
    };

    const adminRes = await client.query(`SELECT id, legacy_id, full_name FROM public.profiles WHERE legacy_id = 'usr_admin_01' LIMIT 1`);
    const adminRow = adminRes.rows[0];
    await client.query(
      `INSERT INTO public.audit_logs (legacy_id, user_id, user_legacy_id, user_name, user_role, action, category, details)
       VALUES ($1, $2, $3, $4, 'admin', 'SYSTEM_TEST_DATA_CLEANUP', 'SETTINGS', $5)`,
      [
        `aud_${Date.now()}_cleanup`,
        adminRow?.id || null,
        adminRow?.legacy_id || 'usr_admin_01',
        adminRow?.full_name || 'System Cleanup',
        `Removed verified QA test artifacts (${deleted.customers} customers, ${deleted.products_services} products, ${deleted.transactions} transactions, ${deleted.payments} payments, ${deleted.receipts} receipts, ${deleted.notification_logs} delivery logs, ${deleted.audit_logs} synthetic audit entries). Reset next receipt sequence to ${nextReceiptSequence}.`,
      ]
    );

    await client.query('COMMIT');
    await createLiveDatabaseBackupAndInventory(pool, 'post_cleanup_inventory_report.json');
    return { alreadyCleaned: false, deleted, nextReceiptSequence };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
