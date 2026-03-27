require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, getPool } = require('../config/database');
const { createTables } = require('./migrate');
const logger = require('../utils/logger');

// Vietnamese bakery data
const categoryData = [
  { name: 'Bánh kem', slug: 'banh-kem', description: 'Các loại bánh kem sinh nhật, kỷ niệm' },
  { name: 'Bánh mì', slug: 'banh-mi', description: 'Bánh mì các loại tươi mỗi ngày' },
  { name: 'Bánh ngọt Pháp', slug: 'banh-ngot-phap', description: 'Croissant, éclair, macaron' },
  { name: 'Bánh cupcake', slug: 'banh-cupcake', description: 'Cupcake đẹp mắt nhiều hương vị' },
  { name: 'Bánh cookies', slug: 'banh-cookies', description: 'Cookies giòn tan thơm bơ' },
  { name: 'Bánh mousse', slug: 'banh-mousse', description: 'Mousse lạnh mát tinh tế' },
  { name: 'Bánh trung thu', slug: 'banh-trung-thu', description: 'Bánh trung thu truyền thống và hiện đại' },
  { name: 'Đồ uống', slug: 'do-uong', description: 'Cà phê, trà, nước ép tươi' },
];

const productTemplates = [
  { name: 'Bánh kem dâu tây', category: 'banh-kem', price: 350000, unit: 'cái', shelf_life: 3 },
  { name: 'Bánh kem chocolate', category: 'banh-kem', price: 380000, unit: 'cái', shelf_life: 3 },
  { name: 'Bánh kem matcha', category: 'banh-kem', price: 420000, unit: 'cái', shelf_life: 3 },
  { name: 'Bánh kem tiramisu', category: 'banh-kem', price: 450000, unit: 'cái', shelf_life: 2 },
  { name: 'Bánh kem vani', category: 'banh-kem', price: 320000, unit: 'cái', shelf_life: 3 },
  { name: 'Bánh mì bơ tươi', category: 'banh-mi', price: 25000, unit: 'ổ', shelf_life: 1 },
  { name: 'Bánh mì pate', category: 'banh-mi', price: 30000, unit: 'ổ', shelf_life: 1 },
  { name: 'Bánh mì sandwich', category: 'banh-mi', price: 45000, unit: 'ổ', shelf_life: 1 },
  { name: 'Bánh mì nguyên cám', category: 'banh-mi', price: 35000, unit: 'ổ', shelf_life: 2 },
  { name: 'Bánh mì hoa cúc', category: 'banh-mi', price: 55000, unit: 'ổ', shelf_life: 2 },
  { name: 'Croissant bơ', category: 'banh-ngot-phap', price: 45000, unit: 'cái', shelf_life: 2 },
  { name: 'Éclair chocolate', category: 'banh-ngot-phap', price: 55000, unit: 'cái', shelf_life: 2 },
  { name: 'Macaron dâu', category: 'banh-ngot-phap', price: 35000, unit: 'cái', shelf_life: 5 },
  { name: 'Macaron matcha', category: 'banh-ngot-phap', price: 35000, unit: 'cái', shelf_life: 5 },
  { name: 'Paris-Brest', category: 'banh-ngot-phap', price: 65000, unit: 'cái', shelf_life: 2 },
  { name: 'Cupcake dâu tây', category: 'banh-cupcake', price: 35000, unit: 'cái', shelf_life: 3 },
  { name: 'Cupcake chocolate', category: 'banh-cupcake', price: 35000, unit: 'cái', shelf_life: 3 },
  { name: 'Cupcake vani', category: 'banh-cupcake', price: 30000, unit: 'cái', shelf_life: 3 },
  { name: 'Cupcake matcha đậu đỏ', category: 'banh-cupcake', price: 40000, unit: 'cái', shelf_life: 3 },
  { name: 'Cupcake caramel', category: 'banh-cupcake', price: 40000, unit: 'cái', shelf_life: 3 },
  { name: 'Cookies bơ hạnh nhân', category: 'banh-cookies', price: 15000, unit: 'cái', shelf_life: 14 },
  { name: 'Cookies chocolate chip', category: 'banh-cookies', price: 15000, unit: 'cái', shelf_life: 14 },
  { name: 'Cookies matcha', category: 'banh-cookies', price: 18000, unit: 'cái', shelf_life: 14 },
  { name: 'Cookies dừa', category: 'banh-cookies', price: 12000, unit: 'cái', shelf_life: 14 },
  { name: 'Cookies hạt điều', category: 'banh-cookies', price: 20000, unit: 'cái', shelf_life: 14 },
  { name: 'Mousse xoài', category: 'banh-mousse', price: 65000, unit: 'cái', shelf_life: 3 },
  { name: 'Mousse dâu tây', category: 'banh-mousse', price: 65000, unit: 'cái', shelf_life: 3 },
  { name: 'Mousse chocolate', category: 'banh-mousse', price: 70000, unit: 'cái', shelf_life: 3 },
  { name: 'Mousse matcha', category: 'banh-mousse', price: 70000, unit: 'cái', shelf_life: 3 },
  { name: 'Mousse chanh leo', category: 'banh-mousse', price: 60000, unit: 'cái', shelf_life: 3 },
  { name: 'Bánh trung thu đậu xanh', category: 'banh-trung-thu', price: 85000, unit: 'cái', shelf_life: 30 },
  { name: 'Bánh trung thu thập cẩm', category: 'banh-trung-thu', price: 95000, unit: 'cái', shelf_life: 30 },
  { name: 'Bánh trung thu lạp xưởng', category: 'banh-trung-thu', price: 90000, unit: 'cái', shelf_life: 30 },
  { name: 'Cà phê đen', category: 'do-uong', price: 25000, unit: 'ly', shelf_life: 0 },
  { name: 'Cà phê sữa', category: 'do-uong', price: 30000, unit: 'ly', shelf_life: 0 },
  { name: 'Trà sữa matcha', category: 'do-uong', price: 45000, unit: 'ly', shelf_life: 0 },
  { name: 'Nước ép cam tươi', category: 'do-uong', price: 35000, unit: 'ly', shelf_life: 0 },
];

const vietnameseCities = ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Biên Hòa', 'Nha Trang', 'Huế', 'Vũng Tàu', 'Đà Lạt'];
const firstNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const middleNames = ['Văn', 'Thị', 'Hữu', 'Minh', 'Quốc', 'Thành', 'Anh', 'Thùy', 'Mai', 'Hồng'];
const lastNames = ['An', 'Bình', 'Cường', 'Dung', 'Đức', 'Giang', 'Hải', 'Hoa', 'Hùng', 'Khoa', 'Lan', 'Linh', 'Long', 'Mai', 'Nam', 'Nga', 'Ngọc', 'Nhung', 'Phong', 'Phương', 'Quân', 'Thảo', 'Thu', 'Tiến', 'Toàn', 'Trang', 'Trung', 'Tuấn', 'Tú', 'Việt'];

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomPhone = () => '0' + randomFrom(['3', '5', '7', '8', '9']) + Array(8).fill(0).map(() => randomInt(0, 9)).join('');
const randomName = () => `${randomFrom(firstNames)} ${randomFrom(middleNames)} ${randomFrom(lastNames)}`;
const randomEmail = (name) => `${name.toLowerCase().replace(/\s+/g, '.').replace(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g, c => {
  const map = {'à':'a','á':'a','ạ':'a','ả':'a','ã':'a','â':'a','ầ':'a','ấ':'a','ậ':'a','ẩ':'a','ẫ':'a','ă':'a','ằ':'a','ắ':'a','ặ':'a','ẳ':'a','ẵ':'a','è':'e','é':'e','ẹ':'e','ẻ':'e','ẽ':'e','ê':'e','ề':'e','ế':'e','ệ':'e','ể':'e','ễ':'e','ì':'i','í':'i','ị':'i','ỉ':'i','ĩ':'i','ò':'o','ó':'o','ọ':'o','ỏ':'o','õ':'o','ô':'o','ồ':'o','ố':'o','ộ':'o','ổ':'o','ỗ':'o','ơ':'o','ờ':'o','ớ':'o','ợ':'o','ở':'o','ỡ':'o','ù':'u','ú':'u','ụ':'u','ủ':'u','ũ':'u','ư':'u','ừ':'u','ứ':'u','ự':'u','ử':'u','ữ':'u','ỳ':'y','ý':'y','ỵ':'y','ỷ':'y','ỹ':'y','đ':'d'};
  return map[c] || c;
})}${randomInt(100, 9999)}@gmail.com`;

const seed = async () => {
  try {
    await connectDB();
    await createTables();
    const pool = getPool();
    logger.info('🌱 Starting seed...');

    // ── 1. Admin + Manager + User accounts ───────────────
    const adminHash = await bcrypt.hash('Admin@123456', 12);
    const managerHash = await bcrypt.hash('Manager@123456', 12);
    const userHash = await bcrypt.hash('User@123456', 12);

    // Check if admin already exists
    const existingAdmin = await pool.request().input('email', 'admin@tiembanhngot.vn').query('SELECT id FROM users WHERE email = @email');
    let adminId;
    if (!existingAdmin.recordset.length) {
      const adminResult = await pool.request()
        .input('full_name', 'Quản Trị Viên').input('email', 'admin@tiembanhngot.vn')
        .input('phone', '0901234567').input('password_hash', adminHash).input('role', 'admin')
        .input('is_active', 1).input('is_verified', 1)
        .query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_verified)
                OUTPUT INSERTED.id VALUES (@full_name, @email, @phone, @password_hash, @role, @is_active, @is_verified)`);
      adminId = adminResult.recordset[0].id;

      await pool.request()
        .input('full_name', 'Quản Lý Cửa Hàng').input('email', 'manager@tiembanhngot.vn')
        .input('phone', '0912345678').input('password_hash', managerHash).input('role', 'manager')
        .input('is_active', 1).input('is_verified', 1)
        .query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_verified)
                VALUES (@full_name, @email, @phone, @password_hash, @role, @is_active, @is_verified)`);

      await pool.request()
        .input('full_name', 'Khách Hàng Demo').input('email', 'user@tiembanhngot.vn')
        .input('phone', '0923456789').input('password_hash', userHash).input('role', 'user')
        .input('is_active', 1).input('is_verified', 1)
        .query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_verified)
                VALUES (@full_name, @email, @phone, @password_hash, @role, @is_active, @is_verified)`);

      logger.info('✅ Default accounts created');
    } else {
      adminId = existingAdmin.recordset[0].id;
      logger.info('ℹ️  Admin already exists, skipping default accounts');
    }

    // ── 2. Extra staff users ───────────────────────────
    for (let i = 0; i < 10; i++) {
      const name = randomName();
      const email = randomEmail(name);
      const existing = await pool.request().input('email', email).query('SELECT id FROM users WHERE email = @email');
      if (existing.recordset.length) continue;
      await pool.request()
        .input('full_name', name).input('email', email).input('phone', randomPhone())
        .input('password_hash', managerHash).input('role', 'manager')
        .input('is_active', 1).input('is_verified', 1)
        .query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_verified)
                VALUES (@full_name, @email, @phone, @password_hash, @role, @is_active, @is_verified)`);
    }
    logger.info('✅ Staff users seeded');

    // ── 3. Categories ─────────────────────────────────
    const catMap = {};
    for (const cat of categoryData) {
      const existing = await pool.request().input('slug', cat.slug).query('SELECT id FROM categories WHERE slug = @slug');
      if (existing.recordset.length) { catMap[cat.slug] = existing.recordset[0].id; continue; }
      const result = await pool.request()
        .input('name', cat.name).input('slug', cat.slug).input('description', cat.description)
        .input('is_active', 1).input('created_by', adminId)
        .query(`INSERT INTO categories (name, slug, description, is_active, created_by) OUTPUT INSERTED.id
                VALUES (@name, @slug, @description, @is_active, @created_by)`);
      catMap[cat.slug] = result.recordset[0].id;
    }
    logger.info('✅ Categories seeded');

    // ── 4. Products ───────────────────────────────────
    const productIds = [];
    let productSkuCounter = 1;
    for (const tmpl of productTemplates) {
      const sku = `BANH${String(productSkuCounter).padStart(4, '0')}`;
      const slug = tmpl.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + `-${productSkuCounter}`;
      const catId = catMap[tmpl.category];
      const existing = await pool.request().input('sku', sku).query('SELECT id FROM products WHERE sku = @sku');
      if (!existing.recordset.length) {
        const costPrice = Math.round(tmpl.price * 0.45 / 1000) * 1000;
        const salePrice = Math.random() > 0.7 ? Math.round(tmpl.price * 0.85 / 1000) * 1000 : null;
        const stock = randomInt(10, 200);
        const result = await pool.request()
          .input('sku', sku).input('name', tmpl.name).input('slug', slug)
          .input('category_id', catId).input('price', tmpl.price)
          .input('cost_price', costPrice).input('sale_price', salePrice)
          .input('unit', tmpl.unit).input('stock_qty', stock).input('min_stock', 5)
          .input('shelf_life_days', tmpl.shelf_life || null)
          .input('is_active', 1).input('is_featured', Math.random() > 0.7 ? 1 : 0)
          .input('created_by', adminId)
          .query(`INSERT INTO products (sku, name, slug, category_id, price, cost_price, sale_price, unit, stock_qty, min_stock, shelf_life_days, is_active, is_featured, created_by)
                  OUTPUT INSERTED.id VALUES (@sku, @name, @slug, @category_id, @price, @cost_price, @sale_price, @unit, @stock_qty, @min_stock, @shelf_life_days, @is_active, @is_featured, @created_by)`);
        productIds.push({ id: result.recordset[0].id, price: tmpl.price, sale_price: salePrice });
      } else {
        productIds.push({ id: existing.recordset[0].id, price: tmpl.price, sale_price: null });
      }
      productSkuCounter++;
    }

    // Extra 60 more products with variations
    for (let i = 0; i < 60; i++) {
      const tmpl = randomFrom(productTemplates);
      const sku = `BANH${String(productSkuCounter).padStart(4, '0')}`;
      const variantName = `${tmpl.name} ${randomFrom(['đặc biệt', 'size L', 'combo', 'mini', 'gift box'])}`;
      const slug = `${tmpl.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}-${productSkuCounter}`;
      const catId = catMap[tmpl.category];
      const price = Math.round(tmpl.price * (0.8 + Math.random() * 0.5) / 1000) * 1000;
      const stock = randomInt(5, 100);
      const existing = await pool.request().input('sku', sku).query('SELECT id FROM products WHERE sku = @sku');
      if (!existing.recordset.length) {
        const result = await pool.request()
          .input('sku', sku).input('name', variantName).input('slug', slug)
          .input('category_id', catId).input('price', price)
          .input('cost_price', Math.round(price * 0.45 / 1000) * 1000).input('sale_price', null)
          .input('unit', tmpl.unit).input('stock_qty', stock).input('min_stock', 5)
          .input('is_active', 1).input('is_featured', 0).input('created_by', adminId)
          .query(`INSERT INTO products (sku, name, slug, category_id, price, cost_price, sale_price, unit, stock_qty, min_stock, is_active, is_featured, created_by)
                  OUTPUT INSERTED.id VALUES (@sku, @name, @slug, @category_id, @price, @cost_price, @sale_price, @unit, @stock_qty, @min_stock, @is_active, @is_featured, @created_by)`);
        productIds.push({ id: result.recordset[0].id, price, sale_price: null });
      }
      productSkuCounter++;
    }
    logger.info(`✅ Products seeded (${productIds.length} products)`);

    // ── 5. Customers (500) ────────────────────────────
    const customerIds = [];
    const existingCustomers = await pool.request().query('SELECT COUNT(*) as cnt FROM customers');
    const customersToCreate = Math.max(0, 500 - existingCustomers.recordset[0].cnt);
    for (let i = 0; i < customersToCreate; i++) {
      const name = randomName();
      const phone = randomPhone();
      const email = Math.random() > 0.3 ? randomEmail(name) : null;
      const city = randomFrom(vietnameseCities);
      const result = await pool.request()
        .input('full_name', name).input('email', email).input('phone', phone)
        .input('city', city).input('gender', Math.random() > 0.5 ? 'male' : 'female')
        .input('loyalty_points', randomInt(0, 500)).input('created_by', adminId)
        .query(`INSERT INTO customers (full_name, email, phone, city, gender, loyalty_points, created_by)
                OUTPUT INSERTED.id VALUES (@full_name, @email, @phone, @city, @gender, @loyalty_points, @created_by)`);
      customerIds.push(result.recordset[0].id);
    }
    if (customerIds.length === 0) {
      const existing = await pool.request().query('SELECT TOP 500 id FROM customers ORDER BY id');
      existing.recordset.forEach(r => customerIds.push(r.id));
    }
    logger.info(`✅ Customers seeded (${customersToCreate} new)`);

    // ── 6. Orders (1500+) ─────────────────────────────
    const statusList = ['pending', 'confirmed', 'processing', 'completed', 'completed', 'completed', 'cancelled'];
    const paymentMethods = ['cash', 'bank_transfer', 'momo', 'vnpay'];
    const existingOrders = await pool.request().query('SELECT COUNT(*) as cnt FROM orders');
    const ordersToCreate = Math.max(0, 1500 - existingOrders.recordset[0].cnt);

    for (let i = 0; i < ordersToCreate; i++) {
      const customerId = customerIds.length > 0 ? randomFrom(customerIds) : null;
      const custResult = customerId ? await pool.request().input('id', customerId)
        .query('SELECT full_name, phone FROM customers WHERE id = @id') : null;
      const custData = custResult?.recordset[0];

      const numItems = randomInt(1, 4);
      const selectedProducts = [];
      const usedProductIds = new Set();
      let subtotal = 0;
      for (let j = 0; j < numItems; j++) {
        const prod = randomFrom(productIds);
        if (usedProductIds.has(prod.id)) continue;
        usedProductIds.add(prod.id);
        const qty = randomInt(1, 5);
        const unitPrice = prod.sale_price || prod.price;
        const itemSubtotal = unitPrice * qty;
        subtotal += itemSubtotal;
        selectedProducts.push({ product_id: prod.id, quantity: qty, unit_price: unitPrice, subtotal: itemSubtotal });
      }
      if (!selectedProducts.length) continue;

      const status = randomFrom(statusList);
      const discount = Math.random() > 0.8 ? Math.round(subtotal * 0.1 / 1000) * 1000 : 0;
      const shipping = randomInt(0, 3) * 15000;
      const total = subtotal - discount + shipping;
      const orderCode = `ORD${Date.now().toString().slice(-8)}${i}`;

      // Random date within last 2 years
      const daysAgo = randomInt(0, 730);
      const orderDate = new Date(Date.now() - daysAgo * 24 * 3600 * 1000);

      const orderResult = await pool.request()
        .input('order_code', orderCode)
        .input('customer_id', customerId)
        .input('customer_name', custData?.full_name || randomName())
        .input('customer_phone', custData?.phone || randomPhone())
        .input('status', status)
        .input('payment_method', randomFrom(paymentMethods))
        .input('payment_status', status === 'completed' ? 'paid' : 'unpaid')
        .input('subtotal', subtotal).input('discount_amount', discount)
        .input('shipping_fee', shipping).input('total_amount', total)
        .input('created_by', adminId).input('created_at', orderDate)
        .query(`INSERT INTO orders (order_code, customer_id, customer_name, customer_phone, status, payment_method, payment_status, subtotal, discount_amount, shipping_fee, total_amount, created_by, created_at, updated_at)
                OUTPUT INSERTED.id VALUES (@order_code, @customer_id, @customer_name, @customer_phone, @status, @payment_method, @payment_status, @subtotal, @discount_amount, @shipping_fee, @total_amount, @created_by, @created_at, @created_at)`);

      const orderId = orderResult.recordset[0].id;
      for (const item of selectedProducts) {
        const prodName = productTemplates[Math.floor(Math.random() * productTemplates.length)].name;
        await pool.request()
          .input('order_id', orderId).input('product_id', item.product_id)
          .input('product_name', prodName).input('unit_price', item.unit_price)
          .input('quantity', item.quantity).input('subtotal', item.subtotal)
          .query(`INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal)
                  VALUES (@order_id, @product_id, @product_name, @unit_price, @quantity, @subtotal)`);
      }

      if (i % 100 === 0) logger.info(`  Orders: ${i}/${ordersToCreate}`);
    }
    logger.info(`✅ Orders seeded (${ordersToCreate} new)`);

    // ── 7. Discounts ──────────────────────────────────
    const discountExist = await pool.request().query('SELECT COUNT(*) as cnt FROM discounts');
    if (discountExist.recordset[0].cnt === 0) {
      const discounts = [
        { code: 'WELCOME10', name: 'Giảm 10% cho khách mới', type: 'percent', value: 10, min_order: 100000 },
        { code: 'SUMMER20', name: 'Giảm 20% mùa hè', type: 'percent', value: 20, min_order: 200000 },
        { code: 'FLAT50K', name: 'Giảm 50,000₫', type: 'fixed', value: 50000, min_order: 300000 },
        { code: 'BIRTHDAY', name: 'Ưu đãi sinh nhật', type: 'percent', value: 15, min_order: 0 },
        { code: 'VIP30', name: 'VIP giảm 30%', type: 'percent', value: 30, min_order: 500000 },
      ];
      for (const d of discounts) {
        await pool.request()
          .input('code', d.code).input('name', d.name).input('type', d.type)
          .input('value', d.value).input('min_order', d.min_order)
          .input('max_uses', randomInt(50, 500)).input('created_by', adminId)
          .query(`INSERT INTO discounts (code, name, type, value, min_order, max_uses, created_by)
                  VALUES (@code, @name, @type, @value, @min_order, @max_uses, @created_by)`);
      }
      logger.info('✅ Discounts seeded');
    }

    // ── Summary ───────────────────────────────────────
    const summary = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL) as users,
        (SELECT COUNT(*) FROM categories WHERE deleted_at IS NULL) as categories,
        (SELECT COUNT(*) FROM products WHERE deleted_at IS NULL) as products,
        (SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL) as customers,
        (SELECT COUNT(*) FROM orders WHERE deleted_at IS NULL) as orders,
        (SELECT COUNT(*) FROM discounts WHERE deleted_at IS NULL) as discounts
    `);
    const s = summary.recordset[0];
    logger.info('🎉 Seed completed!');
    logger.info(`   Users: ${s.users} | Categories: ${s.categories} | Products: ${s.products}`);
    logger.info(`   Customers: ${s.customers} | Orders: ${s.orders} | Discounts: ${s.discounts}`);
    logger.info('');
    logger.info('📋 Default accounts:');
    logger.info('   Admin:   admin@tiembanhngot.vn    / Admin@123456');
    logger.info('   Manager: manager@tiembanhngot.vn  / Manager@123456');
    logger.info('   User:    user@tiembanhngot.vn     / User@123456');
    process.exit(0);
  } catch (err) {
    logger.error('Seed failed:', err);
    process.exit(1);
  }
};

seed();
