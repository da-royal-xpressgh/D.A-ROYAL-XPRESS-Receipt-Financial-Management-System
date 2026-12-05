-- ============================================================================
-- Migration 001: Initial Enterprise Financial Schema for D.A ROYAL XPRESS
-- Idempotent creation of all 20 relational tables, constraints, indexes,
-- updated_at triggers, and atomic financial helper functions.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Migration history tracking table (works alongside Supabase CLI schema_migrations)
CREATE TABLE IF NOT EXISTS public.darx_migration_history (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  checksum TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. roles
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Custom',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  color_badge TEXT NOT NULL DEFAULT 'bg-slate-800 text-slate-300 border-slate-700',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. permissions
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  category_label TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. role_permissions
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- 4. profiles (linked to auth.users when signed up via Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  legacy_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. staff
CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  legacy_user_id TEXT UNIQUE,
  custom_permissions TEXT[] NOT NULL DEFAULT '{}',
  department TEXT NOT NULL DEFAULT 'Operations',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. currencies
CREATE TABLE IF NOT EXISTS public.currencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL,
  is_base BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. exchange_rates
CREATE TABLE IF NOT EXISTS public.exchange_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency TEXT NOT NULL DEFAULT 'GHS',
  target_currency TEXT NOT NULL,
  rate_to_base NUMERIC(18, 6) NOT NULL CHECK (rate_to_base > 0),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exchange_rates_currency_current
  ON public.exchange_rates (target_currency, is_current, effective_from DESC);

-- 8. company_settings (singleton config row id = 1)
CREATE TABLE IF NOT EXISTS public.company_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name TEXT NOT NULL DEFAULT 'D.A ROYAL XPRESS',
  tagline TEXT NOT NULL DEFAULT 'DESIGN • BRAND • PRINT • INNOVATE',
  motto TEXT NOT NULL DEFAULT 'Learn • Build • Innovate',
  corporate_statement TEXT NOT NULL DEFAULT '',
  brand_statement TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT 'Accra – Abeka, Ghana',
  address TEXT NOT NULL DEFAULT 'Accra – Abeka, Greater Accra Region, Ghana',
  website TEXT NOT NULL DEFAULT 'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
  email TEXT NOT NULL DEFAULT 'amponsahd9@gmail.com',
  phone_numbers JSONB NOT NULL DEFAULT '["+233 24 592 9496", "+233 24 132 7771"]'::jsonb,
  founder TEXT NOT NULL DEFAULT 'Amponsah Dennis, MIT',
  founder_title TEXT NOT NULL DEFAULT 'Founder & Lead AI Trainer',
  logo_url TEXT NOT NULL DEFAULT '',
  logo_storage_path TEXT NOT NULL DEFAULT '',
  logo_is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  supported_currencies JSONB NOT NULL DEFAULT '["GHS", "USD", "GBP", "EUR", "NGN"]'::jsonb,
  exchange_rates JSONB NOT NULL DEFAULT '{"GHS":1,"USD":15.5,"GBP":19.8,"EUR":16.7,"NGN":0.01}'::jsonb,
  receipt_prefix TEXT NOT NULL DEFAULT 'DARX-REC',
  receipt_number_sequence BIGINT NOT NULL DEFAULT 1001 CHECK (receipt_number_sequence >= 1),
  receipt_terms TEXT NOT NULL DEFAULT '',
  default_currency TEXT NOT NULL DEFAULT 'GHS',
  tax_rate_percent NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (tax_rate_percent >= 0),
  signature_title TEXT NOT NULL DEFAULT 'Amponsah Dennis, MIT - Founder & Lead AI Trainer',
  signature_image TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT 'Accra, Ghana',
  category TEXT NOT NULL DEFAULT 'Corporate',
  notes TEXT NOT NULL DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  archived_by TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_archived_name ON public.customers (is_archived, name);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone);

-- 10. products_services
CREATE TABLE IF NOT EXISTS public.products_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Custom Services',
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  unit TEXT NOT NULL DEFAULT 'Unit',
  cost_price NUMERIC(14, 2),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_category_active ON public.products_services (category, active);

-- 11. transactions
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  customer_legacy_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_address TEXT NOT NULL DEFAULT '',
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  currency TEXT NOT NULL DEFAULT 'GHS',
  exchange_rate_snapshot NUMERIC(18, 6) NOT NULL DEFAULT 1.0,
  subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  grand_total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  outstanding_balance NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (outstanding_balance >= 0),
  payment_status TEXT NOT NULL DEFAULT 'Unpaid'
    CHECK (payment_status IN ('Paid', 'Partially Paid', 'Unpaid', 'Refunded', 'Voided')),
  order_status TEXT NOT NULL DEFAULT 'New',
  notes TEXT NOT NULL DEFAULT '',
  is_cleared BOOLEAN NOT NULL DEFAULT FALSE,
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_legacy_id TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transactions_customer ON public.transactions (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_currency_date ON public.transactions (currency, transaction_date DESC);

-- 12. service_orders
CREATE TABLE IF NOT EXISTS public.service_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  order_reference TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  order_status TEXT NOT NULL DEFAULT 'New',
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. order_items
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  service_order_id UUID REFERENCES public.service_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products_services(id) ON DELETE SET NULL,
  product_legacy_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Custom Services',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(14, 2) NOT NULL CHECK (line_total >= 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  unit TEXT NOT NULL DEFAULT 'Unit',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_order_items_txn ON public.order_items (transaction_id);

-- 14. receipts
CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  receipt_number TEXT NOT NULL UNIQUE,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  transaction_legacy_id TEXT NOT NULL DEFAULT '',
  payment_legacy_id TEXT NOT NULL DEFAULT '',
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_legacy_id TEXT NOT NULL DEFAULT '',
  amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  payment_type TEXT NOT NULL DEFAULT 'Full Payment',
  balance_remaining NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (balance_remaining >= 0),
  issue_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_legacy_id TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Paid'
    CHECK (status IN ('Paid', 'Partially Paid', 'Unpaid', 'Refunded', 'Voided')),
  void_reason TEXT,
  voided_at TIMESTAMPTZ,
  voided_by TEXT,
  cleared_from_view BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  archived_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_receipts_customer_created ON public.receipts (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_currency_status ON public.receipts (currency, status, cleared_from_view);

-- 15. receipt_items
CREATE TABLE IF NOT EXISTS public.receipt_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id UUID NOT NULL REFERENCES public.receipts(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products_services(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Custom Services',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(14, 2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt ON public.receipt_items (receipt_id);

-- 16. payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  idempotency_key TEXT UNIQUE,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  transaction_legacy_id TEXT NOT NULL DEFAULT '',
  transaction_reference TEXT NOT NULL DEFAULT '',
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_legacy_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  receipt_id UUID REFERENCES public.receipts(id) ON DELETE RESTRICT,
  receipt_number TEXT NOT NULL DEFAULT '',
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  exchange_rate_snapshot NUMERIC(18, 6) NOT NULL DEFAULT 1.0,
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  payment_type TEXT NOT NULL DEFAULT 'Full Payment',
  reference_note TEXT NOT NULL DEFAULT '',
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_legacy_id TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_txn_created ON public.payments (transaction_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_currency_created ON public.payments (currency, created_at DESC);

-- 17. refunds
CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
  receipt_id UUID REFERENCES public.receipts(id) ON DELETE RESTRICT,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  reason TEXT NOT NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. audit_logs (append-only financial & administrative security trail)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_legacy_id TEXT NOT NULL DEFAULT '',
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  category TEXT NOT NULL,
  details TEXT NOT NULL,
  record_id TEXT,
  annotation TEXT,
  retention_tag TEXT,
  annotated_by TEXT,
  annotated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_category ON public.audit_logs (category, action);

-- 19. attachments (Supabase Storage object metadata)
CREATE TABLE IF NOT EXISTS public.attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('company_logo', 'staff_avatar', 'receipt', 'transaction', 'financial_document')),
  entity_id TEXT NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bucket_id, storage_path)
);

-- 20. notification_logs (client receipt delivery & dispatch history)
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id TEXT UNIQUE,
  receipt_id UUID REFERENCES public.receipts(id) ON DELETE SET NULL,
  receipt_number TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_legacy_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  recipient_contact TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL,
  export_format TEXT NOT NULL DEFAULT 'PDF',
  status TEXT NOT NULL DEFAULT 'Prepared',
  message_text TEXT NOT NULL DEFAULT '',
  provider_details TEXT NOT NULL DEFAULT '',
  staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_legacy_id TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notification_logs_receipt ON public.notification_logs (receipt_number, created_at DESC);

-- Triggers for updated_at columns
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roles', 'profiles', 'staff', 'currencies', 'company_settings',
    'customers', 'products_services', 'transactions', 'service_orders', 'receipts'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Record migration
INSERT INTO public.darx_migration_history (version, name)
VALUES ('20261205000001', 'initial_schema')
ON CONFLICT (version) DO NOTHING;
