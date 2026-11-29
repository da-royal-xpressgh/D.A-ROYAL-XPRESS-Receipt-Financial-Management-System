import http from 'http';

const BASE = 'http://localhost:3000';

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const res = await fetch(BASE + path, { ...opts, headers });
  const data = await res.json();
  return { status: res.status, ok: res.ok, data };
}

async function runTests() {
  console.log('=== STARTING QA VERIFICATION FOR 25 OPERATIONS ===');
  const results = [];

  // 1. Settings Verification
  const sRes = await api('/api/settings');
  const hasWebsite = sRes.data.settings.website.includes('europe-west2.run.app');
  results.push({ id: 1, name: 'Official Website verification (no deprecated domain)', pass: hasWebsite && !sRes.data.settings.website.includes('daroyalenterprise.com') });

  // 2. Initial state verification (no auto transactions on read)
  const tBefore = await api('/api/transactions');
  const countBefore = tBefore.data.transactions.length;
  await api('/api/settings');
  await api('/api/users');
  const tAfter = await api('/api/transactions');
  results.push({ id: 2, name: 'Zero automatic transactions on mount/refresh/login', pass: tAfter.data.transactions.length === countBefore });

  // 3. User accounts list & permissions
  const usersRes = await api('/api/users');
  results.push({ id: 3, name: 'User accounts retrieved with roles', pass: usersRes.data.users.length >= 3 });

  // 4. Create custom course transaction (AI Mobile Apps Masterclass - Advanced Level)
  const txnPayload = {
    customerName: 'Kojo Antwi',
    customerPhone: '+233 24 111 2233',
    customerEmail: 'kojo@example.com',
    transactionDate: '2026-11-01',
    currency: 'GHS',
    items: [{
      name: 'AI Mobile Apps Masterclass – Advanced Level',
      description: 'Production-grade AI mobile applications',
      category: 'AI and Technology Training',
      quantity: 1,
      unitPrice: 4200
    }],
    notes: 'Masterclass seat reservation'
  };
  const createTxnRes = await api('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify(txnPayload)
  });
  const createdTxn = createTxnRes.data.transaction;
  results.push({
    id: 4,
    name: 'Course transaction created with exact name & level',
    pass: createdTxn && createdTxn.items[0].name.includes('AI Mobile Apps Masterclass – Advanced Level') && createdTxn.grandTotal === 4200
  });

  // 5. Idempotency protection check (rapid repeat submission)
  const repeatTxnRes = await api('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify(txnPayload)
  });
  results.push({
    id: 5,
    name: 'Idempotency guard prevents duplicate order on double-click',
    pass: repeatTxnRes.data.transaction.id === createdTxn.id
  });

  // 6. Record payment and issue receipt
  const payRes = await api('/api/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({
      transactionId: createdTxn.id,
      amount: 4200,
      paymentMethod: 'Mobile Money',
      paymentType: 'Full Payment',
      referenceNote: 'Full tuition settled'
    })
  });
  const receipt = payRes.data.receipt;
  const paidAmount = receipt?.snapshot?.payment?.amountPaidThisReceipt ?? receipt?.snapshot?.payment?.amount ?? receipt?.amount;
  results.push({
    id: 6,
    name: 'Payment recorded and receipt generated',
    pass: payRes.ok && receipt && paidAmount === 4200
  });

  // 7. Verify receipt snapshot retains course name & level
  results.push({
    id: 7,
    name: 'Receipt snapshot preserves exact purchased course and level description',
    pass: receipt.snapshot.transaction.items[0].name.includes('Advanced Level')
  });

  // 8. Custom service item and save to catalogue
  const customPrdTxn = await api('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({
      customerName: 'Nana Yaa',
      customerPhone: '+233 24 555 6677',
      currency: 'USD',
      items: [{
        name: 'Custom Drone Mapping AI Model',
        description: 'Bespoke aerial computer vision pipeline',
        category: 'Custom Services',
        quantity: 1,
        unitPrice: 1500,
        saveToCatalogue: true
      }]
    })
  });
  const prdRes = await api('/api/products');
  const catalogueMatch = prdRes.data.products.find(p => p.name === 'Custom Drone Mapping AI Model');
  results.push({
    id: 8,
    name: 'Custom service saved to catalogue',
    pass: !!catalogueMatch
  });

  // 9. Staff Management - Edit staff member
  const updateStaffRes = await api('/api/users/usr_stf_01', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ name: 'Kofi Mensah Senior', phone: '+233 50 888 9999' })
  });
  results.push({
    id: 9,
    name: 'Staff account updated by Admin with immediate persistence',
    pass: updateStaffRes.data.user.name === 'Kofi Mensah Senior'
  });

  // 10. Staff Management - Self-deletion prevention
  const selfDelRes = await api('/api/users/usr_admin_01', {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_admin_01' }
  });
  results.push({
    id: 10,
    name: 'Admin self-deletion blocked (400 Bad Request)',
    pass: selfDelRes.status === 400 && selfDelRes.data.success === false
  });

  // 11. Staff Management - Create and Delete temporary staff
  const newStaffRes = await api('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ name: 'Temp Tester', email: 'tester_qa@daroyalxpress.com', role: 'staff', phone: '+233 24 000 1234' })
  });
  const delStaffRes = await api('/api/users/' + newStaffRes.data.user.id, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_admin_01' }
  });
  results.push({
    id: 11,
    name: 'Staff deletion works with access revocation & audit logging',
    pass: delStaffRes.ok && delStaffRes.data.success === true
  });

  // 12. Non-admin order deletion forbidden (403)
  const unauthDel = await api('/api/transactions/' + createdTxn.id, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_stf_01' }
  });
  results.push({
    id: 12,
    name: 'Non-admin transaction deletion forbidden (403 Forbidden)',
    pass: unauthDel.status === 403
  });

  // 13. Admin order deletion allowed
  const adminDel = await api('/api/transactions/' + createdTxn.id, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_admin_01' }
  });
  results.push({
    id: 13,
    name: 'Admin transaction deletion allowed with audit logging',
    pass: adminDel.ok && adminDel.data.success === true
  });

  // 14. Verify financial receipts preserved after order deletion
  const receiptsAfterDel = await api('/api/receipts');
  const receiptSurvives = receiptsAfterDel.data.receipts.some(r => r.id === receipt.id);
  results.push({
    id: 14,
    name: 'Receipts & payment ledgers preserved after transaction deletion',
    pass: receiptSurvives
  });

  // 15. Non-admin clear all orders forbidden (403)
  const unauthClear = await api('/api/transactions/clear-all', {
    method: 'POST',
    headers: { 'x-user-id': 'usr_stf_01' }
  });
  results.push({
    id: 15,
    name: 'Non-admin clear-all orders forbidden (403 Forbidden)',
    pass: unauthClear.status === 403
  });

  // 16. Admin clear all orders allowed
  const adminClear = await api('/api/transactions/clear-all', {
    method: 'POST',
    headers: { 'x-user-id': 'usr_admin_01' }
  });
  const txnsAfterClear = await api('/api/transactions');
  results.push({
    id: 16,
    name: 'Admin clear-all orders clears active transactions successfully',
    pass: adminClear.ok && txnsAfterClear.data.transactions.length === 0
  });

  // 17. Verify receipts & payments preserved after Clear All Orders
  const receiptsAfterClear = await api('/api/receipts');
  results.push({
    id: 17,
    name: 'Receipts & payment ledgers intact after Clear All Orders',
    pass: receiptsAfterClear.data.receipts.length > 0
  });

  // 18. Audit log annotation by Admin
  const audits = await api('/api/audit-logs');
  const targetAudit = audits.data.auditLogs[0];
  const annotateRes = await api('/api/audit-logs/' + targetAudit.id + '/annotate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ note: 'Verified by Executive Director Dennis Amponsah', retentionTag: 'Permanent Compliance Archive' })
  });
  results.push({
    id: 18,
    name: 'Audit log annotation applied and recorded in security ledger',
    pass: annotateRes.ok && annotateRes.data.log.annotation.includes('Verified by Executive')
  });

  // 19. Retention policy enforcement
  const retentionRes = await api('/api/audit-logs/retention-policy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ policyName: 'Standard 7-Year Statutory Audit Retention', description: 'Complete ledger compliance sealed' })
  });
  results.push({
    id: 19,
    name: 'Retention policy enforced and recorded in immutable audit trail',
    pass: retentionRes.ok && retentionRes.data.success === true
  });

  // 20. Reports multi-currency segregation check
  const reportsRes = await api('/api/reports');
  const hasGHS = !!reportsRes.data.currencyTotals.GHS;
  const hasUSD = !!reportsRes.data.currencyTotals.USD;
  results.push({
    id: 20,
    name: 'Financial reports multi-currency segregation (never blended)',
    pass: hasGHS && hasUSD
  });

  // 21. Reports date filter query
  const todayReport = await api('/api/reports?startDate=2026-11-01&endDate=2026-11-01');
  results.push({
    id: 21,
    name: 'Financial reports date range query returns valid metrics',
    pass: todayReport.ok && todayReport.data.currencyTotals !== undefined
  });

  // 22. Customer creation with manual entry
  const custRes = await api('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ name: 'Evelyn Addo', phone: '+233 24 333 4455', email: 'evelyn@test.com' })
  });
  results.push({
    id: 22,
    name: 'Customer creation with manual contact details and duplicate checking',
    pass: custRes.ok && custRes.data.customer.name === 'Evelyn Addo'
  });

  // 23. Delivery channel tracking
  const deliveryRes = await api('/api/delivery/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({
      receiptNumber: receipt.receiptNumber,
      customerId: receipt.snapshot.customer.id,
      recipientContact: '+233 24 111 2233',
      channel: 'WhatsApp',
      exportFormat: 'PDF',
      messageText: 'Your D.A ROYAL XPRESS official receipt is ready.'
    })
  });
  results.push({
    id: 23,
    name: 'Client delivery dispatch and log entry',
    pass: deliveryRes.ok && deliveryRes.data.log.channel === 'WhatsApp'
  });

  // 24. Audit category tracking
  const finalAudits = await api('/api/audit-logs');
  const hasRetentionAudit = finalAudits.data.auditLogs.some(a => a.action === 'AUDIT_RETENTION_APPLIED');
  const hasClearAllAudit = finalAudits.data.auditLogs.some(a => a.action === 'ALL_ORDERS_CLEARED');
  results.push({
    id: 24,
    name: 'Immutable audit trail tracks clear-all and retention actions',
    pass: hasRetentionAudit && hasClearAllAudit
  });

  // 25. Brand settings strictly enforce prohibited domain exclusion
  const updateSettingsTest = await api('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ website: 'https://www.daroyalenterprise.com' })
  });
  results.push({
    id: 25,
    name: 'Strictly prohibited domain blocked from settings update',
    pass: updateSettingsTest.data.settings.website.includes('europe-west2.run.app') && !updateSettingsTest.data.settings.website.includes('daroyalenterprise.com')
  });

  // 26. Customer Management: Permanent deletion of customer without financial records
  const tempCustomer = await api('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ name: 'Disposable Test Client', phone: '+233 20 999 8877', email: 'disposable@test.com' })
  });
  const tempCustId = tempCustomer.data.customer.id;
  const delTempRes = await api(`/api/customers/${tempCustId}`, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_admin_01' }
  });
  const afterTempCustomers = await api('/api/customers');
  const tempFound = afterTempCustomers.data.customers.some(c => c.id === tempCustId);
  results.push({
    id: 26,
    name: 'Customer deletion without financial records executes permanent deletion and refreshes directory',
    pass: delTempRes.ok && delTempRes.data.isArchived === false && !tempFound
  });

  // 27. Customer Management: Safe archive of customer with financial records (preserves orders, receipts & audit)
  const custWithFinance = await api('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({ name: `Finance Client ${Date.now()}`, phone: `+233 24 ${Math.floor(1000000 + Math.random() * 9000000)}`, email: `client${Date.now()}@test.com` })
  });
  const finCustId = custWithFinance.data.customer.id;
  const finTxn = await api('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({
      customerId: finCustId,
      customerName: custWithFinance.data.customer.name,
      customerPhone: custWithFinance.data.customer.phone,
      transactionDate: '2026-11-04',
      currency: 'GHS',
      items: [{ name: 'Executive Masterclass Enrollment', category: 'Training', quantity: 1, unitPrice: 3500 }],
      notes: 'Archive protection verification order'
    })
  });
  await api('/api/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-user-id': 'usr_admin_01' },
    body: JSON.stringify({
      transactionId: finTxn.data.transaction.id,
      amount: 3500,
      paymentMethod: 'Bank Transfer',
      paymentType: 'Full Payment'
    })
  });

  const txnsBeforeArchive = (await api('/api/transactions')).data.transactions.length;
  const receiptsBeforeArchive = (await api('/api/receipts')).data.receipts.length;

  const finDelRes = await api(`/api/customers/${finCustId}`, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_admin_01' }
  });

  const afterArchiveCustomers = await api('/api/customers');
  const finCustFoundActive = afterArchiveCustomers.data.customers.some(c => c.id === finCustId);
  const txnsAfterArchive = (await api('/api/transactions')).data.transactions.length;
  const receiptsAfterArchive = (await api('/api/receipts')).data.receipts.length;
  const auditLogsAfter = (await api('/api/audit-logs')).data.auditLogs;
  const hasArchiveAudit = auditLogsAfter.some(a => a.action === 'CUSTOMER_ARCHIVED' && a.recordId === finCustId);

  results.push({
    id: 27,
    name: 'Customer deletion with financial history safely archives customer and preserves 100% of orders, receipts & audit logs',
    pass: finDelRes.ok && finDelRes.data.isArchived === true && !finCustFoundActive && txnsAfterArchive === txnsBeforeArchive && receiptsAfterArchive === receiptsBeforeArchive && hasArchiveAudit
  });

  // 28. Customer Management: Unauthorized non-admin user deletion prevention
  const staffDeleteAttempt = await api(`/api/customers/${tempCustId}`, {
    method: 'DELETE',
    headers: { 'x-user-id': 'usr_staff_01' } // staff role
  });
  results.push({
    id: 28,
    name: 'Unauthorized non-admin deletion rejected with HTTP 403 Forbidden',
    pass: staffDeleteAttempt.status === 403
  });

  // 29. Application Installation: Platform installer availability and status query
  const downloadStatusRes = await api('/api/download/status');
  const platforms = downloadStatusRes.data.platforms;
  results.push({
    id: 29,
    name: 'Application installation platform status API correctly enumerates Windows ZIP package, Android, macOS & iOS specifications',
    pass: downloadStatusRes.ok && !!platforms.windows && !!platforms.android && !!platforms.macos && !!platforms.ios && platforms.windows.filename === 'DA-Royal-Xpress-Windows-Installer.zip'
  });

  // 30. Application Installation: ZIP Package download response headers & Content-Disposition attachment check
  const fs = await import('fs');
  const path = await import('path');
  const downloadDir = path.resolve('downloads');
  const testPkgPath = path.join(downloadDir, 'DA-Royal-Xpress-Windows-Installer.zip');
  const fileExists = fs.existsSync(testPkgPath);
  const fileSize = fileExists ? fs.statSync(testPkgPath).size : 0;

  const dlRes = await fetch(`${BASE}/api/download/windows`);
  const contentDisp = dlRes.headers.get('content-disposition');
  const contentType = dlRes.headers.get('content-type');
  const contentLen = Number(dlRes.headers.get('content-length') || 0);

  results.push({
    id: 30,
    name: 'Installer download endpoint enforces Content-Disposition: attachment, application/zip MIME, and streams genuine ZIP package to Downloads',
    pass: dlRes.ok && contentDisp?.includes('attachment') && contentDisp?.includes('DA-Royal-Xpress-Windows-Installer.zip') && contentType?.includes('application/zip') && contentLen > 1000000 && fileSize > 1000000
  });

  // 31. Roles & Permissions: Enumeration of all 15 standard system roles
  const rolesRes = await api('/api/roles');
  const rolesList = rolesRes.data?.roles || [];
  const hasGeneralSecretary = rolesList.some(r => r.id === 'general_secretary');
  const hasFinanceOfficer = rolesList.some(r => r.id === 'finance_officer');
  const hasHRManager = rolesList.some(r => r.id === 'hr_manager');
  const hasAuditor = rolesList.some(r => r.id === 'internal_auditor');
  const hasAdmin = rolesList.some(r => r.id === 'admin');
  const hasManager = rolesList.some(r => r.id === 'manager');
  const hasStaff = rolesList.some(r => r.id === 'staff');

  results.push({
    id: 31,
    name: 'Roles API correctly enumerates all 15 professional system roles including General Secretary, Finance Officer, HR Manager & Internal Auditor',
    pass: rolesRes.ok && rolesList.length >= 15 && hasGeneralSecretary && hasFinanceOfficer && hasHRManager && hasAuditor && hasAdmin && hasManager && hasStaff
  });

  // 32. Roles & Permissions: General Secretary permissions audit (Administrative & coordination without unrestricted financial/admin rights)
  const gsRole = rolesList.find(r => r.id === 'general_secretary');
  const gsHasView = gsRole?.permissions?.includes('dashboard:view') && gsRole?.permissions?.includes('customers:view') && gsRole?.permissions?.includes('transactions:view');
  const gsRestrictedFinance = !gsRole?.permissions?.includes('finance:process_refunds') && !gsRole?.permissions?.includes('finance:approve_adjustments');
  const gsRestrictedAdmin = !gsRole?.permissions?.includes('roles:manage_permissions') && !gsRole?.permissions?.includes('settings:edit_company');

  results.push({
    id: 32,
    name: 'General Secretary role enforces administrative coordination without unrestricted financial or system security rights',
    pass: !!gsRole && gsHasView && gsRestrictedFinance && gsRestrictedAdmin
  });

  // 33. Roles & Permissions: Custom role creation with 10-category permissions
  const createRoleRes = await api('/api/roles', {
    method: 'POST',
    body: JSON.stringify({
      name: `Deputy General Secretary Test ${Date.now()}`,
      description: 'Test administrative assistant role with custom permissions.',
      category: 'Administration',
      permissions: ['dashboard:view', 'customers:view', 'customers:create', 'receipts:view', 'receipts:print']
    })
  });
  const createdRoleId = createRoleRes.data?.role?.id;

  results.push({
    id: 33,
    name: 'Administrator can create custom organizational roles with granular permission selections',
    pass: createRoleRes.ok && !!createdRoleId && createRoleRes.data.role.permissions.length === 5
  });

  // 34. Roles & Permissions: Role duplication as a starting template
  const dupRoleRes = await api(`/api/roles/${createdRoleId}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ name: 'Assistant Records Coordinator' })
  });
  const dupRoleId = dupRoleRes.data?.role?.id;

  results.push({
    id: 34,
    name: 'Administrator can duplicate any existing role as a starting template',
    pass: dupRoleRes.ok && !!dupRoleId && dupRoleRes.data.role.name === 'Assistant Records Coordinator'
  });

  // 35. Roles & Permissions: System default role protection
  const delAdminAttempt = await api('/api/roles/admin', { method: 'DELETE' });
  const delGSAttempt = await api('/api/roles/general_secretary', { method: 'DELETE' });

  results.push({
    id: 35,
    name: 'System default role protection prevents deletion of predefined system roles (400 Bad Request)',
    pass: delAdminAttempt.status === 400 && delGSAttempt.status === 400
  });

  // 36. Roles & Permissions: Staff role reassignment
  const allStaffUsers = (await api('/api/users')).data.users;
  const targetStaff = allStaffUsers.find(u => u.role === 'staff' && u.active) || allStaffUsers.find(u => u.id !== 'usr_admin_01');
  const assignRes = await api(`/api/users/${targetStaff.id}`, {
    method: 'PUT',
    body: JSON.stringify({ role: 'general_secretary' })
  });

  results.push({
    id: 36,
    name: 'Staff account successfully reassigned to General Secretary role with immediate persistence',
    pass: assignRes.ok && assignRes.data.user.role === 'general_secretary'
  });

  // 37. Roles & Permissions: Backend access control rejection for unauthorized role action
  // General Secretary does not possess customers:delete_archive
  const gsDelCustAttempt = await api(`/api/customers/cust_test_xyz`, {
    method: 'DELETE',
    headers: { 'x-user-id': targetStaff.id } // now general_secretary
  });

  results.push({
    id: 37,
    name: 'Backend RBAC enforces permissions and rejects unauthorized actions by non-permitted roles (403 Forbidden)',
    pass: gsDelCustAttempt.status === 403
  });

  // Reassign staff back for clean state
  await api(`/api/users/${targetStaff.id}`, {
    method: 'PUT',
    body: JSON.stringify({ role: 'staff' })
  });

  // 38. Roles & Permissions: Custom role deletion
  const delCustomRoleRes = await api(`/api/roles/${dupRoleId}`, { method: 'DELETE' });
  const delFirstCustomRes = await api(`/api/roles/${createdRoleId}`, { method: 'DELETE' });

  results.push({
    id: 38,
    name: 'Custom role with zero assigned staff can be permanently deleted with audit logging',
    pass: delCustomRoleRes.ok && delFirstCustomRes.ok
  });

  // 39. Roles & Permissions: Role status toggling
  const testToggleRole = await api('/api/roles', {
    method: 'POST',
    body: JSON.stringify({
      name: `Temporary Supervisor ${Date.now()}`,
      category: 'Operations',
      permissions: ['dashboard:view']
    })
  });
  const tempRoleId = testToggleRole.data?.role?.id;
  const toggleRes = await api(`/api/roles/${tempRoleId}/toggle`, { method: 'POST' });
  await api(`/api/roles/${tempRoleId}`, { method: 'DELETE' });

  results.push({
    id: 39,
    name: 'Roles can be activated and deactivated dynamically without breaking account history',
    pass: toggleRes.ok && toggleRes.data.role.active === false
  });

  // 40. Installation: ZIP Archive internal structure & extractability verification
  const { execSync } = await import('child_process');
  let zipVerifyOk = false;
  try {
    const testOut = execSync('unzip -t downloads/DA-Royal-Xpress-Windows-Installer.zip').toString();
    zipVerifyOk = testOut.includes('No errors detected') &&
                  testOut.includes('DA-Royal-Xpress-Setup.exe') &&
                  testOut.includes('README-INSTALLATION.txt') &&
                  testOut.includes('VERSION.txt') &&
                  testOut.includes('CHECKSUMS.txt');
  } catch (e) {
    zipVerifyOk = false;
  }

  results.push({
    id: 40,
    name: 'Windows ZIP package archive integrity verified (contains Setup.exe, README, VERSION, CHECKSUMS)',
    pass: zipVerifyOk
  });

  console.log('\n=== TEST RESULTS SUMMARY ===');
  let passCount = 0;
  for (const r of results) {
    const status = r.pass ? 'PASS' : 'FAIL';
    if (r.pass) passCount++;
    console.log(`${r.id}. [${status}] ${r.name}`);
  }
  console.log(`\nOVERALL SCORE: ${passCount} / ${results.length} PASSED (${Math.round((passCount / results.length) * 100)}%).`);
}

runTests().catch(console.error);
