-- ============================================================================
-- Migration 004: Default Currencies, Exchange Rates, Permissions & 15 Roles
-- Fully idempotent (ON CONFLICT DO NOTHING / DO UPDATE)
-- ============================================================================

INSERT INTO public.currencies (code, name, symbol, is_base, active)
VALUES
  ('GHS', 'Ghana Cedi', 'GH₵', TRUE, TRUE),
  ('USD', 'US Dollar', '$', FALSE, TRUE),
  ('GBP', 'British Pound', '£', FALSE, TRUE),
  ('EUR', 'Euro', '€', FALSE, TRUE),
  ('NGN', 'Nigerian Naira', '₦', FALSE, TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.exchange_rates (base_currency, target_currency, rate_to_base, is_current)
SELECT 'GHS', v.code, v.rate, TRUE
FROM (VALUES
  ('GHS', 1.000000),
  ('USD', 15.500000),
  ('GBP', 19.800000),
  ('EUR', 16.700000),
  ('NGN', 0.010000)
) AS v(code, rate)
WHERE NOT EXISTS (
  SELECT 1 FROM public.exchange_rates er
  WHERE er.target_currency = v.code AND er.is_current = TRUE
);

INSERT INTO public.company_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.roles (slug, name, description, category, is_system, active, color_badge)
VALUES
  ('admin', 'Administrator', 'Highest administrative authority with unrestricted access to all modules, financial ledgers, settings, and staff security controls.', 'Executive & Governance', TRUE, TRUE, 'bg-[#d4af37]/20 text-[#f5cf58] border-[#d4af37]/40'),
  ('manager', 'Manager', 'Operational business leadership with authority over orders, staff oversight, receipts, customer relations, and business reporting.', 'Executive & Governance', TRUE, TRUE, 'bg-blue-950/60 text-blue-300 border-blue-800/50'),
  ('staff', 'Staff', 'Standard front-office operator responsible for order entry, customer intake, payment collection, and receipt printing.', 'Operations', TRUE, TRUE, 'bg-slate-800 text-slate-300 border-slate-700'),
  ('general_secretary', 'General Secretary', 'Corporate administrative and executive coordination without unrestricted financial or system security rights.', 'Administration', TRUE, TRUE, 'bg-purple-950/60 text-purple-300 border-purple-800/50'),
  ('finance_officer', 'Finance Officer / Accountant', 'Fiscal controller managing bank deposits, instalment ledgers, multi-currency reporting, refunds, and financial adjustments.', 'Finance & Accounting', TRUE, TRUE, 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50'),
  ('hr_manager', 'Human Resource Manager', 'Oversees staff personnel records, team onboarding, role allocations, and attendance compliance.', 'Human Resources', TRUE, TRUE, 'bg-teal-950/60 text-teal-300 border-teal-800/50'),
  ('operations_manager', 'Operations Manager', 'Manages production workflows, client delivery logistics, framing/printing fulfillment, and workshop team dispatch.', 'Operations', TRUE, TRUE, 'bg-orange-950/60 text-orange-300 border-orange-800/50'),
  ('sales_marketing_officer', 'Sales & Marketing Officer', 'Focuses on client prospect conversion, training student registration, creative quotes, and customer engagement.', 'Sales & Customer Relations', TRUE, TRUE, 'bg-amber-950/60 text-amber-300 border-amber-800/50'),
  ('customer_service_officer', 'Customer Service Officer', 'Client front desk liaison, phone inquiries, order status tracking, and satisfaction follow-ups.', 'Sales & Customer Relations', TRUE, TRUE, 'bg-sky-950/60 text-sky-300 border-sky-800/50'),
  ('it_system_admin', 'IT / System Administrator', 'Maintains technical server stability, desktop installer packages, network endpoints, and system security integrity.', 'Technical & Systems', TRUE, TRUE, 'bg-cyan-950/60 text-cyan-300 border-cyan-800/50'),
  ('project_manager', 'Project Manager', 'Oversees software, mobile app, and bespoke branding deliverables, milestone timelines, and client project fulfillment.', 'Operations', TRUE, TRUE, 'bg-indigo-950/60 text-indigo-300 border-indigo-800/50'),
  ('records_officer', 'Records Officer', 'Maintains institutional documentation, physical archives, customer files, and statutory record preservation.', 'Administration', TRUE, TRUE, 'bg-stone-950/60 text-stone-300 border-stone-800/50'),
  ('internal_auditor', 'Internal Auditor', 'Independent inspection of financial transactions, payments, operational logs, and audit trails with strict read-only review rights.', 'Executive & Governance', TRUE, TRUE, 'bg-rose-950/60 text-rose-300 border-rose-800/50'),
  ('supervisor', 'Supervisor', 'Floor supervision for printing, laser cutting, and mounting workshops with frontline order tracking.', 'Operations', TRUE, TRUE, 'bg-yellow-950/60 text-yellow-300 border-yellow-800/50'),
  ('receptionist', 'Receptionist / Front Desk Officer', 'First point of customer contact, greeting visitors, customer registration, and basic receipt reprints.', 'Administration', TRUE, TRUE, 'bg-pink-950/60 text-pink-300 border-pink-800/50')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.darx_migration_history (version, name)
VALUES ('20261205000004', 'seed_defaults')
ON CONFLICT (version) DO NOTHING;
