-- D.A ROYAL XPRESS - Migration 20261206000002
-- Decouple Payment Recording from Receipt Issuance, Enforce 1-to-1 Payment<->Receipt Integrity,
-- and Repair Any Malformed Date Snapshots

-- 1. Add payment_id UUID FK on public.receipts referencing public.payments(id)
ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS payment_id UUID REFERENCES public.payments(id) ON DELETE RESTRICT;

-- Backfill receipts.payment_id from existing payments linkage
UPDATE public.receipts r
SET payment_id = p.id
FROM public.payments p
WHERE r.payment_id IS NULL
  AND (
    p.receipt_id = r.id
    OR (r.payment_legacy_id <> '' AND p.legacy_id = r.payment_legacy_id)
  );

-- Ensure payments.receipt_id remains nullable and defaults to NULL for un-receipted payments
ALTER TABLE public.payments
  ALTER COLUMN receipt_id DROP NOT NULL;

ALTER TABLE public.payments
  ALTER COLUMN receipt_number SET DEFAULT '';

-- 2. Enforce strict 1-to-1 uniqueness where linked (prevents duplicate receipts for the same payment)
CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_unique_payment_id
  ON public.receipts (payment_id)
  WHERE payment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_unique_receipt_id
  ON public.payments (receipt_id)
  WHERE receipt_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_unreceipted
  ON public.payments (created_at DESC)
  WHERE receipt_id IS NULL;

-- 3. Update RLS policy on public.payments so explicit receipt generation (receipts:create)
--    can link receipt_id / receipt_number on an existing recorded payment
DROP POLICY IF EXISTS payments_update_refund_only ON public.payments;
CREATE POLICY payments_update_authorized ON public.payments
  FOR UPDATE TO authenticated
  USING (
    public.has_permission('receipts:create')
    OR public.has_permission('receipts:void')
    OR public.has_permission('finance:process_refunds')
  )
  WITH CHECK (
    public.has_permission('receipts:create')
    OR public.has_permission('receipts:void')
    OR public.has_permission('finance:process_refunds')
  );

-- 4. Repair any malformed snapshot->'transaction'->>'transactionDate' strings in public.receipts
UPDATE public.receipts r
SET snapshot = jsonb_set(
  r.snapshot,
  '{transaction,transactionDate}',
  to_jsonb(
    COALESCE(
      (SELECT to_char(t.transaction_date, 'YYYY-MM-DD') FROM public.transactions t WHERE t.id = r.transaction_id LIMIT 1),
      to_char(r.issue_date AT TIME ZONE 'UTC', 'YYYY-MM-DD')
    )
  ),
  true
)
WHERE r.snapshot ? 'transaction'
  AND (
    (r.snapshot->'transaction'->>'transactionDate') IS NULL
    OR (r.snapshot->'transaction'->>'transactionDate') !~ '^\d{4}-\d{2}-\d{2}'
  );
