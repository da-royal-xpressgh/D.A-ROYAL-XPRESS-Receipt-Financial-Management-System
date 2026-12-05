-- ============================================================================
-- Migration 003: Supabase Storage Buckets & Access Policies
-- Public bucket: company-assets (official company logo & branding assets)
-- Private buckets: staff-avatars, receipt-attachments, financial-documents
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('company-assets', 'company-assets', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('staff-avatars', 'staff-avatars', FALSE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('receipt-attachments', 'receipt-attachments', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
  ('financial-documents', 'financial-documents', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'text/csv'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS policies
DROP POLICY IF EXISTS "company_assets_public_read" ON storage.objects;
CREATE POLICY "company_assets_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'company-assets');

DROP POLICY IF EXISTS "company_assets_admin_write" ON storage.objects;
CREATE POLICY "company_assets_admin_write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'company-assets' AND public.has_permission('settings:edit_company'));

DROP POLICY IF EXISTS "company_assets_admin_update" ON storage.objects;
CREATE POLICY "company_assets_admin_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'company-assets' AND public.has_permission('settings:edit_company'));

DROP POLICY IF EXISTS "private_receipts_read" ON storage.objects;
CREATE POLICY "private_receipts_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'receipt-attachments'
    AND (public.has_permission('receipts:view') OR public.has_permission('audit:view_logs'))
  );

DROP POLICY IF EXISTS "private_receipts_insert" ON storage.objects;
CREATE POLICY "private_receipts_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'receipt-attachments'
    AND (public.has_permission('receipts:create') OR public.has_permission('receipts:export'))
  );

DROP POLICY IF EXISTS "private_financial_docs_read" ON storage.objects;
CREATE POLICY "private_financial_docs_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'financial-documents'
    AND (public.has_permission('finance:view_reports') OR public.has_permission('audit:view_logs'))
  );

DROP POLICY IF EXISTS "private_financial_docs_insert" ON storage.objects;
CREATE POLICY "private_financial_docs_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'financial-documents'
    AND (public.has_permission('finance:record_payments') OR public.has_permission('reports:export'))
  );

DROP POLICY IF EXISTS "private_staff_avatars_read" ON storage.objects;
CREATE POLICY "private_staff_avatars_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'staff-avatars' AND public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "private_staff_avatars_write" ON storage.objects;
CREATE POLICY "private_staff_avatars_write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'staff-avatars' AND public.current_staff_role() IS NOT NULL);

INSERT INTO public.darx_migration_history (version, name)
VALUES ('20261205000003', 'storage_buckets')
ON CONFLICT (version) DO NOTHING;
