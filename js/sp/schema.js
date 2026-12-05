/* ============================================================
   Shamelah Pro ERP — الشاملة برو
   schema.js — المصدر الوحيد لتعريف الجداول
   - يُستخدم في الواجهة (النسخ الاحتياطي، الاستعادة، النماذج)
   - ويُولَّد منه ملف SQL لقاعدة Supabase عبر: node tools/gen-sql.js
   كل جدول يحصل تلقائياً على: id, company_id, created_by, created_at, updated_at, is_active
   الأنواع: text | num | int | bool | date | ts | json | uuid
   r  = أدوار القراءة (فارغ = كل أعضاء الشركة)
   w  = أدوار الكتابة (المالك والمدير العام لهم صلاحية دائماً)
   ============================================================ */
(function (g) {
  const ALL = '*'; // كل أعضاء الشركة
  const MGR = ['branch_manager'];
  const ACC = ['accountant'];
  const WH = ['warehouse'];
  const REP = ['sales_rep'];
  const DRV = ['driver'];
  const POS = ['cashier'];
  const S = {
    companies: { root: true, w: [], c: {
      name: 'text', name_en: 'text', slug: 'text', custom_domain: 'text', activity: 'text', logo_url: 'text', phone: 'text', email: 'text',
      address: 'text', city: 'text', country: 'text', tax_no: 'text', cr_no: 'text', currency: 'text', vat_rate: 'num',
      fiscal_start: 'text', settings: 'json', plan: 'text', subscription_ends: 'date', subscription_status: 'text' } },
    branches: { w: MGR, c: { name: 'text', code: 'text', address: 'text', city: 'text', phone: 'text', manager_id: 'uuid' } },
    warehouses: { w: [...MGR, ...WH], c: { branch_id: 'uuid', name: 'text', code: 'text', kind: 'text', address: 'text', keeper_id: 'uuid', vehicle_id: 'uuid' } },
    departments: { w: MGR, c: { name: 'text', code: 'text', manager_id: 'uuid', branch_id: 'uuid' } },
    pos_points: { w: MGR, c: { branch_id: 'uuid', warehouse_id: 'uuid', name: 'text', kind: 'text', manager_id: 'uuid' } },
    users_profiles: { w: [], self: true, c: {
      user_id: 'uuid', full_name: 'text', email: 'text', phone: 'text', role: 'text', branch_id: 'uuid', department_id: 'uuid',
      warehouse_id: 'uuid', employee_id: 'uuid', pos_id: 'uuid', avatar_url: 'text', permissions: 'json', last_seen: 'ts', username: 'text' } },
    roles: { w: [], c: { key: 'text', name: 'text', permissions: 'json' } },

    product_categories: { w: [...MGR, ...WH], c: { name: 'text', name_en: 'text', parent_id: 'uuid', sort: 'int', image_url: 'text', icon: 'text' } },
    brands: { w: [...MGR, ...WH], c: { name: 'text', logo_url: 'text' } },
    products: { w: [...MGR, ...WH], c: {
      parent_id: 'uuid', variant_label: 'text', sku: 'text', barcode: 'text', name: 'text', name_en: 'text', description: 'text',
      category_id: 'uuid', brand_id: 'uuid', unit: 'text', pack_qty: 'num', cost_price: 'num', sale_price: 'num', wholesale_price: 'num',
      compare_price: 'num', vat_rate: 'num', variable_cost_pct: 'num', min_stock: 'num', max_stock: 'num', weight: 'num',
      image_url: 'text', images: 'json', tags: 'json', track_batches: 'bool', is_published: 'bool', is_featured: 'bool', sort: 'int' } },
    batches: { w: [...MGR, ...WH], c: { product_id: 'uuid', batch_no: 'text', production_date: 'date', expiry_date: 'date', warehouse_id: 'uuid', qty: 'num', supplier_id: 'uuid', note: 'text' } },
    inventory_movements: { w: [...MGR, ...WH, ...DRV, ...POS, ...REP], c: {
      date: 'ts', type: 'text', product_id: 'uuid', batch_id: 'uuid', qty: 'num', unit_cost: 'num', from_wh: 'uuid', to_wh: 'uuid',
      ref_type: 'text', ref_id: 'uuid', ref_no: 'text', user_id: 'uuid', note: 'text' } },
    stock_counts: { w: [...MGR, ...WH], c: { no: 'text', warehouse_id: 'uuid', date: 'date', status: 'text', lines: 'json', note: 'text', approved_by: 'uuid' } },
    suppliers: { w: [...MGR, ...WH, ...ACC], c: { name: 'text', phone: 'text', email: 'text', address: 'text', tax_no: 'text', contact: 'text', opening_balance: 'num', terms_days: 'int', note: 'text' } },
    purchase_orders: { w: [...MGR, ...WH, ...ACC], c: {
      no: 'text', supplier_id: 'uuid', warehouse_id: 'uuid', branch_id: 'uuid', department_id: 'uuid', date: 'date', due_date: 'date', status: 'text',
      lines: 'json', subtotal: 'num', discount: 'num', vat: 'num', total: 'num', paid: 'num', received_at: 'ts', received_by: 'uuid', note: 'text', cost_center_id: 'uuid' } },

    customers: { w: [...MGR, ...REP, ...POS, ...ACC], c: {
      code: 'text', name: 'text', kind: 'text', phone: 'text', email: 'text', address: 'text', city: 'text', lat: 'num', lng: 'num',
      tax_no: 'text', credit_limit: 'num', opening_balance: 'num', rep_id: 'uuid', branch_id: 'uuid', price_list: 'text', tags: 'json', note: 'text' } },
    sales_orders: { w: [...MGR, ...REP, ...POS, ...WH, ...DRV, ...ACC], c: {
      no: 'text', track_code: 'text', source: 'text', branch_id: 'uuid', pos_id: 'uuid', warehouse_id: 'uuid', customer_id: 'uuid', rep_id: 'uuid',
      quote_id: 'uuid', date: 'ts', status: 'text', lines: 'json', subtotal: 'num', discount: 'num', vat: 'num', delivery_fee: 'num', total: 'num',
      payment_method: 'text', payment_status: 'text', paid_amount: 'num', delivery_required: 'bool', customer_name: 'text', phone: 'text',
      address: 'text', city: 'text', coupon: 'text', invoice_id: 'uuid', delivery_id: 'uuid', picked_by: 'uuid', picked_at: 'ts', note: 'text' } },
    invoices: { w: [...MGR, ...REP, ...POS, ...DRV, ...ACC, ...WH], c: {
      no: 'text', kind: 'text', order_id: 'uuid', ref_invoice_id: 'uuid', customer_id: 'uuid', rep_id: 'uuid', branch_id: 'uuid', pos_id: 'uuid',
      date: 'ts', due_date: 'date', lines: 'json', subtotal: 'num', discount: 'num', vat: 'num', delivery_fee: 'num', total: 'num', cogs: 'num',
      paid: 'num', status: 'text', note: 'text', cost_center_id: 'uuid' } },
    payments: { w: [...MGR, ...REP, ...POS, ...DRV, ...ACC], c: {
      no: 'text', direction: 'text', party_type: 'text', party_id: 'uuid', invoice_id: 'uuid', purchase_id: 'uuid', amount: 'num', method: 'text',
      account_code: 'text', date: 'ts', collected_by: 'uuid', delivery_id: 'uuid', status: 'text', note: 'text' } },
    quotes: { w: [...MGR, ...REP, ...POS], c: {
      no: 'text', rep_id: 'uuid', pos_id: 'uuid', branch_id: 'uuid', customer_id: 'uuid', customer_name: 'text', date: 'date', valid_until: 'date',
      lines: 'json', subtotal: 'num', discount: 'num', vat: 'num', total: 'num', status: 'text', order_id: 'uuid', follow_up: 'date', sent_at: 'ts', note: 'text' } },
    visits: { w: [...MGR, ...REP], c: { rep_id: 'uuid', customer_id: 'uuid', date: 'ts', purpose: 'text', outcome: 'text', lat: 'num', lng: 'num', note: 'text' } },
    coupons: { w: MGR, c: { code: 'text', kind: 'text', value: 'num', min_total: 'num', starts: 'date', ends: 'date', max_uses: 'int', used: 'int' } },
    reviews: { w: MGR, c: { target: 'text', product_id: 'uuid', order_id: 'uuid', customer_name: 'text', phone: 'text', rating: 'int', comment: 'text', status: 'text', reply: 'text', replied_at: 'ts' } },

    vehicles: { w: [...MGR, ...WH], c: { plate: 'text', model: 'text', kind: 'text', capacity_kg: 'num', capacity_m3: 'num', branch_id: 'uuid', warehouse_id: 'uuid', status: 'text', note: 'text' } },
    drivers: { w: [...MGR, ...WH], c: { employee_id: 'uuid', user_id: 'uuid', name: 'text', phone: 'text', license_no: 'text', license_expiry: 'date', vehicle_id: 'uuid', branch_id: 'uuid', status: 'text' } },
    deliveries: { w: [...MGR, ...WH, ...DRV], c: {
      no: 'text', code: 'text', driver_id: 'uuid', vehicle_id: 'uuid', warehouse_id: 'uuid', date: 'date', status: 'text', order_ids: 'json',
      loaded_at: 'ts', loaded_by: 'uuid', started_at: 'ts', completed_at: 'ts', unloaded_at: 'ts', cash_collected: 'num', cash_handed: 'num', note: 'text' } },
    delivery_items: { w: [...MGR, ...WH, ...DRV], c: {
      delivery_id: 'uuid', order_id: 'uuid', customer_id: 'uuid', seq: 'int', status: 'text', lines: 'json', proof_photo: 'text', signature: 'text',
      receiver_name: 'text', note: 'text', reason: 'text', lat: 'num', lng: 'num', delivered_at: 'ts', collected_amount: 'num' } },
    qr_codes: { w: [...MGR, ...WH, ...DRV, ...REP, ...POS], c: { code: 'text', kind: 'text', ref_id: 'uuid', label: 'text', data: 'json' } },
    scans: { w: ALL, c: { code: 'text', kind: 'text', action: 'text', ref_type: 'text', ref_id: 'uuid', user_id: 'uuid', qty: 'num', result: 'text', lat: 'num', lng: 'num', at: 'ts' } },
    returns: { w: [...MGR, ...WH, ...DRV, ...ACC, ...POS], c: {
      no: 'text', order_id: 'uuid', invoice_id: 'uuid', delivery_id: 'uuid', customer_id: 'uuid', driver_id: 'uuid', date: 'ts', lines: 'json',
      reason: 'text', status: 'text', warehouse_id: 'uuid', refund_amount: 'num', received_by: 'uuid', received_at: 'ts', note: 'text' } },

    employees: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: {
      user_id: 'uuid', code: 'text', full_name: 'text', phone: 'text', email: 'text', national_id: 'text', job_title: 'text', role_kind: 'text',
      department_id: 'uuid', branch_id: 'uuid', pos_id: 'uuid', hire_date: 'date', contract_type: 'text', contract_end: 'date', base_salary: 'num',
      housing: 'num', transport: 'num', phone_allow: 'num', other_allow: 'num', extra_costs: 'num', commission_pct: 'num', iban: 'text', status: 'text', note: 'text', fingerprint_id: 'text', shift_start: 'text', shift_end: 'text', webauthn: 'json', cost_center_id: 'uuid' } },
    attendance: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: { employee_id: 'uuid', date: 'date', check_in: 'text', check_out: 'text', status: 'text', note: 'text', in_src: 'text', out_src: 'text', late_min: 'int', work_min: 'int', overtime_min: 'int', edited_by: 'uuid', device: 'text' } },
    leaves: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: { employee_id: 'uuid', kind: 'text', date_from: 'date', date_to: 'date', days: 'num', status: 'text', note: 'text' } },
    employee_txns: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: { employee_id: 'uuid', kind: 'text', amount: 'num', date: 'date', month: 'text', settled: 'bool', note: 'text' } },
    payroll: { r: [...MGR, ...ACC], w: ACC, c: {
      month: 'text', employee_id: 'uuid', base: 'num', allowances: 'num', commission: 'num', bonuses: 'num', deductions: 'num', advances: 'num',
      net: 'num', status: 'text', paid_date: 'date', note: 'text' } },
    sales_targets: { r: [...MGR, ...ACC, ...REP], w: [...MGR, ...ACC], c: {
      employee_id: 'uuid', month: 'text', salary_total: 'num', fixed_costs: 'num', cm_ratio: 'num', multiplier: 'num', min_target: 'num',
      breakeven: 'num', target: 'num', manual_target: 'num', cm_target: 'num', cm_breakeven: 'num', note: 'text' } },
    sales_performance: { r: [...MGR, ...ACC, ...REP], w: [...MGR, ...ACC], c: {
      employee_id: 'uuid', month: 'text', sales: 'num', returns: 'num', net_sales: 'num', collections: 'num', contribution: 'num', target: 'num',
      achievement: 'num', cm_goal: 'num', achievement_sales: 'num', quotes: 'int', quotes_value: 'num', quotes_won: 'int', visits: 'int', orders: 'int' } },

    budgets: { r: [...MGR, ...ACC], w: [...ACC], c: { department_id: 'uuid', branch_id: 'uuid', month: 'text', amount: 'num', category: 'text', alert_pct: 'num', note: 'text' } },
    expenses: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: {
      no: 'text', date: 'date', department_id: 'uuid', branch_id: 'uuid', employee_id: 'uuid', supplier_id: 'uuid', project: 'text', cost_center_id: 'uuid', account_code: 'text',
      amount: 'num', vat: 'num', method: 'text', paid_from: 'text', status: 'text', attachment: 'text', note: 'text' } },
    accounting_accounts: { r: [...MGR, ...ACC], w: ACC, c: { code: 'text', name: 'text', name_en: 'text', type: 'text', parent_code: 'text', is_system: 'bool', ifrs: 'text', cf: 'text', is_group: 'bool', note: 'text' } },
    journal_entries: { r: [...MGR, ...ACC], w: ACC, c: { no: 'text', date: 'date', memo: 'text', lines: 'json', source: 'text', status: 'text', ref: 'text', attachments: 'json', approved_by: 'uuid', approved_at: 'ts', reversal_of: 'uuid', cost_center: 'text', cost_center_id: 'uuid' } },
    fixed_assets: { r: [...MGR, ...ACC], w: ACC, c: {
      code: 'text', name: 'text', category: 'text', branch_id: 'uuid', department_id: 'uuid', supplier_id: 'uuid', acquired: 'date', cost: 'num', salvage: 'num', life_months: 'int',
      asset_acc: 'text', dep_acc: 'text', accdep_acc: 'text', paid_from: 'text', status: 'text', disposed: 'date', disposal_value: 'num', serial: 'text', location: 'text', note: 'text', cost_center_id: 'uuid', vehicle_id: 'uuid' } },

    message_groups: { w: MGR, c: { name: 'text', kind: 'text', ref_id: 'uuid', member_ids: 'json', icon: 'text' } },
    messages: { w: ALL, msg: true, c: {
      thread_id: 'uuid', from_user: 'uuid', to_users: 'json', group_id: 'uuid', subject: 'text', body: 'text', priority: 'text',
      kind: 'text', attachments: 'json', read_by: 'json', starred_by: 'json' } },
    notifications: { w: ALL, notif: true, c: { user_id: 'uuid', target_role: 'text', title: 'text', body: 'text', kind: 'text', link: 'text', ref_id: 'uuid', read_by: 'json' } },

    // الشاملة برو: دراسات أدوات المنصة (الجدوى والتحليل المالي...) المحفوظة في ملف الشركة
    tool_studies: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: { tool_id: 'text', title: 'text', inputs: 'json', lang: 'text', note: 'text', employee_id: 'uuid', score: 'num' } },
    // V8: مراكز التكلفة والمشاريع (المقاولات، الأقسام، الفروع، العقود)
    cost_centers: { r: [...MGR, ...ACC], w: [...MGR, ...ACC], c: {
      code: 'text', name: 'text', kind: 'text', parent_id: 'uuid', customer_id: 'uuid', manager_id: 'uuid', branch_id: 'uuid', contract_value: 'num', budget: 'num',
      start_date: 'date', end_date: 'date', status: 'text', completion: 'num', location: 'text', note: 'text' } },

    backups: { r: [...ACC], w: ACC, c: { kind: 'text', size: 'int', counts: 'json', note: 'text', file_path: 'text' } },
    audit_logs: { r: [...MGR, ...ACC], w: ALL, c: { user_id: 'uuid', action: 'text', table_name: 'text', row_id: 'uuid', details: 'json', at: 'ts' } }
  };
  // الجداول المشمولة بالنسخ الاحتياطي والاستعادة والتقرير الشامل (كل الجداول عدا الشركة نفسها)
  const TABLES = Object.keys(S).filter((t) => !S[t].root);
  const out = { SCHEMA: S, TABLES, ROLES: ['owner', 'admin', 'branch_manager', 'accountant', 'warehouse', 'sales_rep', 'driver', 'cashier', 'employee'] };
  if (typeof module !== 'undefined') module.exports = out; else g.SP_SCHEMA = out;
})(typeof window !== 'undefined' ? window : globalThis);
