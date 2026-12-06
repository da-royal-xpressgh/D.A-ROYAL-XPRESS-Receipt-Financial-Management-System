-- ============================================================================
-- Migration 005: Administrator-Authorized Staff Access Requests Queue
-- Stores pending staff onboarding requests so visitors cannot self-register
-- directly as active users or administrators without admin review.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.staff_access_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT 'Operations',
  requested_role TEXT NOT NULL DEFAULT 'staff',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_by_name TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_access_requests_status_email
  ON public.staff_access_requests (status, LOWER(email));

DROP TRIGGER IF EXISTS trg_staff_access_requests_updated_at ON public.staff_access_requests;
CREATE TRIGGER trg_staff_access_requests_updated_at
  BEFORE UPDATE ON public.staff_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.staff_access_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_access_requests_admin_read" ON public.staff_access_requests;
CREATE POLICY "staff_access_requests_admin_read"
  ON public.staff_access_requests
  FOR SELECT
  USING (
    public.current_staff_role() = 'admin'
    OR public.has_permission('staff:create')
    OR public.has_permission('staff:view')
  );

DROP POLICY IF EXISTS "staff_access_requests_admin_update" ON public.staff_access_requests;
CREATE POLICY "staff_access_requests_admin_update"
  ON public.staff_access_requests
  FOR UPDATE
  USING (
    public.current_staff_role() = 'admin'
    OR public.has_permission('staff:create')
  )
  WITH CHECK (
    public.current_staff_role() = 'admin'
    OR public.has_permission('staff:create')
  );
