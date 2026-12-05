-- ============================================================================
-- Migration 002: Row Level Security (RLS) & Role-Based Authorization Policies
-- Enforces database-level permissions for all 20 tables using Supabase Auth.
-- ============================================================================

-- Helper: resolve current authenticated staff profile ID
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id
  FROM public.profiles p
  WHERE p.auth_user_id = auth.uid()
    AND p.active = TRUE
  LIMIT 1;
$$;

-- Helper: resolve current authenticated user's active role slug
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.slug
  FROM public.staff s
  JOIN public.profiles p ON p.id = s.profile_id
  JOIN public.roles r ON r.id = s.role_id
  WHERE p.auth_user_id = auth.uid()
    AND p.active = TRUE
    AND s.active = TRUE
    AND r.active = TRUE
  LIMIT 1;
$$;

-- Helper: verify granular RBAC permission at PostgreSQL level
CREATE OR REPLACE FUNCTION public.has_permission(required_perm TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_slug TEXT;
  v_role_id UUID;
  v_custom TEXT[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT r.slug, r.id, s.custom_permissions
  INTO v_role_slug, v_role_id, v_custom
  FROM public.staff s
  JOIN public.profiles p ON p.id = s.profile_id
  JOIN public.roles r ON r.id = s.role_id
  WHERE p.auth_user_id = auth.uid()
    AND p.active = TRUE
    AND s.active = TRUE
    AND r.active = TRUE
  LIMIT 1;

  IF v_role_slug IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_role_slug = 'admin' THEN
    RETURN TRUE;
  END IF;

  IF v_custom IS NOT NULL AND required_perm = ANY(v_custom) THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.role_permissions rp
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE rp.role_id = v_role_id
      AND perm.code = required_perm
  );
END;
$$;

-- Enable RLS on every sensitive application table
ALTER TABLE public.darx_migration_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Drop any pre-existing policies before creating idempotent policies
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- Migration history: read-only for authenticated admins
CREATE POLICY migration_history_admin_select ON public.darx_migration_history
  FOR SELECT TO authenticated
  USING (public.current_staff_role() = 'admin');

-- Roles, Permissions, Role Permissions
CREATE POLICY roles_select_active_staff ON public.roles
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY roles_manage_admin ON public.roles
  FOR ALL TO authenticated
  USING (public.has_permission('roles:manage_permissions'))
  WITH CHECK (public.has_permission('roles:manage_permissions'));

CREATE POLICY permissions_select_staff ON public.permissions
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY role_permissions_select_staff ON public.role_permissions
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY role_permissions_manage ON public.role_permissions
  FOR ALL TO authenticated
  USING (public.has_permission('roles:manage_permissions'))
  WITH CHECK (public.has_permission('roles:manage_permissions'));

-- Profiles & Staff
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.has_permission('staff:view') OR public.current_staff_role() IS NOT NULL);

CREATE POLICY profiles_insert_admin ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('staff:create'));

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() OR public.has_permission('staff:edit'))
  WITH CHECK (auth_user_id = auth.uid() OR public.has_permission('staff:edit'));

CREATE POLICY profiles_delete_admin ON public.profiles
  FOR DELETE TO authenticated
  USING (public.current_staff_role() = 'admin' AND auth_user_id IS DISTINCT FROM auth.uid());

CREATE POLICY staff_select ON public.staff
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY staff_insert ON public.staff
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('staff:create'));

CREATE POLICY staff_update ON public.staff
  FOR UPDATE TO authenticated
  USING (public.has_permission('staff:edit') OR public.has_permission('staff:assign_roles') OR public.has_permission('staff:deactivate'))
  WITH CHECK (public.has_permission('staff:edit') OR public.has_permission('staff:assign_roles') OR public.has_permission('staff:deactivate'));

CREATE POLICY staff_delete ON public.staff
  FOR DELETE TO authenticated
  USING (public.current_staff_role() = 'admin' AND profile_id IS DISTINCT FROM public.current_profile_id());

-- Currencies, Exchange Rates & Company Settings
CREATE POLICY currencies_select ON public.currencies
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY currencies_manage ON public.currencies
  FOR ALL TO authenticated
  USING (public.has_permission('settings:manage_currency'))
  WITH CHECK (public.has_permission('settings:manage_currency'));

CREATE POLICY exchange_rates_select ON public.exchange_rates
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY exchange_rates_insert ON public.exchange_rates
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('settings:manage_currency'));

CREATE POLICY company_settings_select ON public.company_settings
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY company_settings_update ON public.company_settings
  FOR UPDATE TO authenticated
  USING (public.has_permission('settings:edit_company') OR public.has_permission('settings:manage_currency') OR public.has_permission('settings:receipt_config'))
  WITH CHECK (public.has_permission('settings:edit_company') OR public.has_permission('settings:manage_currency') OR public.has_permission('settings:receipt_config'));

-- Customers
CREATE POLICY customers_select ON public.customers
  FOR SELECT TO authenticated
  USING (public.has_permission('customers:view'));

CREATE POLICY customers_insert ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('customers:create'));

CREATE POLICY customers_update ON public.customers
  FOR UPDATE TO authenticated
  USING (public.has_permission('customers:edit') OR public.has_permission('customers:delete_archive'))
  WITH CHECK (public.has_permission('customers:edit') OR public.has_permission('customers:delete_archive'));

CREATE POLICY customers_delete ON public.customers
  FOR DELETE TO authenticated
  USING (public.current_staff_role() = 'admin');

-- Products & Services
CREATE POLICY products_select ON public.products_services
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY products_insert ON public.products_services
  FOR INSERT TO authenticated
  WITH CHECK (public.current_staff_role() IN ('admin', 'manager', 'operations_manager'));

CREATE POLICY products_update ON public.products_services
  FOR UPDATE TO authenticated
  USING (public.current_staff_role() IN ('admin', 'manager', 'operations_manager'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'manager', 'operations_manager'));

-- Transactions, Service Orders & Order Items
CREATE POLICY transactions_select ON public.transactions
  FOR SELECT TO authenticated
  USING (public.has_permission('transactions:view') OR public.has_permission('finance:view_reports') OR public.has_permission('dashboard:financial_summaries'));

CREATE POLICY transactions_insert ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('transactions:create'));

CREATE POLICY transactions_update ON public.transactions
  FOR UPDATE TO authenticated
  USING (public.has_permission('transactions:edit') OR public.has_permission('orders:update_status') OR public.has_permission('finance:record_payments'))
  WITH CHECK (public.has_permission('transactions:edit') OR public.has_permission('orders:update_status') OR public.has_permission('finance:record_payments'));

CREATE POLICY transactions_delete ON public.transactions
  FOR DELETE TO authenticated
  USING (public.current_staff_role() = 'admin');

CREATE POLICY service_orders_select ON public.service_orders
  FOR SELECT TO authenticated
  USING (public.has_permission('transactions:view') OR public.has_permission('orders:manage'));

CREATE POLICY service_orders_manage ON public.service_orders
  FOR ALL TO authenticated
  USING (public.has_permission('transactions:create') OR public.has_permission('orders:manage') OR public.has_permission('orders:update_status'))
  WITH CHECK (public.has_permission('transactions:create') OR public.has_permission('orders:manage') OR public.has_permission('orders:update_status'));

CREATE POLICY order_items_select ON public.order_items
  FOR SELECT TO authenticated
  USING (public.has_permission('transactions:view') OR public.has_permission('receipts:view'));

CREATE POLICY order_items_insert ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('transactions:create'));

-- Receipts & Receipt Items (Historical records cannot be hard-deleted by non-admins)
CREATE POLICY receipts_select ON public.receipts
  FOR SELECT TO authenticated
  USING (public.has_permission('receipts:view') OR public.has_permission('finance:view_reports'));

CREATE POLICY receipts_insert ON public.receipts
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('receipts:create') OR public.has_permission('finance:record_payments'));

CREATE POLICY receipts_update ON public.receipts
  FOR UPDATE TO authenticated
  USING (public.has_permission('receipts:void') OR public.has_permission('receipts:edit') OR public.current_staff_role() = 'admin')
  WITH CHECK (public.has_permission('receipts:void') OR public.has_permission('receipts:edit') OR public.current_staff_role() = 'admin');

CREATE POLICY receipt_items_select ON public.receipt_items
  FOR SELECT TO authenticated
  USING (public.has_permission('receipts:view'));

CREATE POLICY receipt_items_insert ON public.receipt_items
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('receipts:create') OR public.has_permission('finance:record_payments'));

-- Payments & Refunds (Strict financial integrity: payments cannot be deleted)
CREATE POLICY payments_select ON public.payments
  FOR SELECT TO authenticated
  USING (public.has_permission('finance:view_payments') OR public.has_permission('finance:view_reports') OR public.has_permission('receipts:view'));

CREATE POLICY payments_insert ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('finance:record_payments'));

CREATE POLICY payments_update_refund_only ON public.payments
  FOR UPDATE TO authenticated
  USING (public.has_permission('receipts:void') OR public.has_permission('finance:process_refunds'))
  WITH CHECK (public.has_permission('receipts:void') OR public.has_permission('finance:process_refunds'));

CREATE POLICY refunds_select ON public.refunds
  FOR SELECT TO authenticated
  USING (public.has_permission('finance:view_payments') OR public.has_permission('finance:process_refunds') OR public.has_permission('audit:view_logs'));

CREATE POLICY refunds_insert ON public.refunds
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('finance:process_refunds') OR public.has_permission('receipts:void'));

-- Audit Logs (Read for audit viewers, append-only for active staff, annotate only for Admin)
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_permission('audit:view_logs') OR public.current_staff_role() = 'admin');

CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.current_staff_role() IS NOT NULL);

CREATE POLICY audit_logs_annotate_admin ON public.audit_logs
  FOR UPDATE TO authenticated
  USING (public.current_staff_role() = 'admin')
  WITH CHECK (public.current_staff_role() = 'admin');

-- Attachments & Notification Logs
CREATE POLICY attachments_select ON public.attachments
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

CREATE POLICY attachments_insert ON public.attachments
  FOR INSERT TO authenticated
  WITH CHECK (public.current_staff_role() IS NOT NULL);

CREATE POLICY notification_logs_select ON public.notification_logs
  FOR SELECT TO authenticated
  USING (public.has_permission('receipts:view') OR public.has_permission('audit:view_logs'));

CREATE POLICY notification_logs_insert ON public.notification_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('receipts:export') OR public.has_permission('receipts:print') OR public.has_permission('receipts:create'));

INSERT INTO public.darx_migration_history (version, name)
VALUES ('20261205000002', 'rls_and_security')
ON CONFLICT (version) DO NOTHING;
