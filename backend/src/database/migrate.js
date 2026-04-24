require('dotenv').config();
const { connectDB, getPool, sql } = require('../config/database');
const logger = require('../utils/logger');

const createTables = async () => {
  const pool = getPool();

  // Users table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='users' AND xtype='U')
    CREATE TABLE users (
      id INT IDENTITY(1,1) PRIMARY KEY,
      full_name NVARCHAR(100) NOT NULL,
      email NVARCHAR(150) UNIQUE NOT NULL,
      phone NVARCHAR(20),
      password_hash NVARCHAR(255) NOT NULL,
      role NVARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('admin','manager','user')),
      is_active BIT DEFAULT 1,
      is_verified BIT DEFAULT 0,
      avatar_url NVARCHAR(500),
      address NVARCHAR(500),
      two_factor_secret NVARCHAR(255),
      two_factor_enabled BIT DEFAULT 0,
      password_reset_token NVARCHAR(255),
      password_reset_expires DATETIME2,
      email_verify_token NVARCHAR(255),
      refresh_token NVARCHAR(500),
      last_login DATETIME2,
      login_attempts INT DEFAULT 0,
      locked_until DATETIME2,
      deleted_at DATETIME2 NULL,
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: users');

  // Categories table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='categories' AND xtype='U')
    CREATE TABLE categories (
      id INT IDENTITY(1,1) PRIMARY KEY,
      name NVARCHAR(100) NOT NULL,
      slug NVARCHAR(120) UNIQUE NOT NULL,
      description NVARCHAR(500),
      image_url NVARCHAR(500),
      parent_id INT NULL REFERENCES categories(id),
      sort_order INT DEFAULT 0,
      is_active BIT DEFAULT 1,
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: categories');

  // Products table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='products' AND xtype='U')
    CREATE TABLE products (
      id INT IDENTITY(1,1) PRIMARY KEY,
      sku NVARCHAR(50) UNIQUE NOT NULL,
      name NVARCHAR(200) NOT NULL,
      slug NVARCHAR(220) UNIQUE NOT NULL,
      description NVARCHAR(MAX),
      category_id INT REFERENCES categories(id),
      price DECIMAL(12,2) NOT NULL,
      cost_price DECIMAL(12,2),
      sale_price DECIMAL(12,2),
      unit NVARCHAR(30) DEFAULT N'cái',
      stock_qty INT DEFAULT 0,
      min_stock INT DEFAULT 5,
      image_url NVARCHAR(500),
      images NVARCHAR(MAX),
      is_active BIT DEFAULT 1,
      is_featured BIT DEFAULT 0,
      weight DECIMAL(8,3),
      ingredients NVARCHAR(MAX),
      allergens NVARCHAR(500),
      shelf_life_days INT,
      version INT DEFAULT 1,
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: products');

  // Product versions (versioning)
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='product_versions' AND xtype='U')
    CREATE TABLE product_versions (
      id INT IDENTITY(1,1) PRIMARY KEY,
      product_id INT REFERENCES products(id),
      version INT NOT NULL,
      data NVARCHAR(MAX) NOT NULL,
      changed_by INT REFERENCES users(id),
      change_reason NVARCHAR(500),
      created_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: product_versions');

  // Customers table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='customers' AND xtype='U')
    CREATE TABLE customers (
      id INT IDENTITY(1,1) PRIMARY KEY,
      user_id INT NULL REFERENCES users(id),
      full_name NVARCHAR(100) NOT NULL,
      email NVARCHAR(150),
      phone NVARCHAR(20) NOT NULL,
      address NVARCHAR(500),
      ward NVARCHAR(100),
      district NVARCHAR(100),
      city NVARCHAR(100),
      date_of_birth DATE,
      gender NVARCHAR(10),
      loyalty_points INT DEFAULT 0,
      total_spent DECIMAL(15,2) DEFAULT 0,
      notes NVARCHAR(MAX),
      is_active BIT DEFAULT 1,
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: customers');

  // Orders table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='orders' AND xtype='U')
    CREATE TABLE orders (
      id INT IDENTITY(1,1) PRIMARY KEY,
      order_code NVARCHAR(30) UNIQUE NOT NULL,
      customer_id INT REFERENCES customers(id),
      customer_name NVARCHAR(100),
      customer_phone NVARCHAR(20),
      customer_address NVARCHAR(500),
      status NVARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','ready','delivering','completed','cancelled','refunded')),
      payment_method NVARCHAR(30) DEFAULT 'cash' CHECK (payment_method IN ('cash','bank_transfer','momo','vnpay','zalo_pay')),
      payment_status NVARCHAR(20) DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','partial','refunded')),
      subtotal DECIMAL(15,2) DEFAULT 0,
      discount_amount DECIMAL(15,2) DEFAULT 0,
      discount_code NVARCHAR(30),
      shipping_fee DECIMAL(12,2) DEFAULT 0,
      tax_amount DECIMAL(12,2) DEFAULT 0,
      total_amount DECIMAL(15,2) DEFAULT 0,
      notes NVARCHAR(MAX),
      delivery_date DATETIME2,
      assigned_to INT REFERENCES users(id),
      cancelled_reason NVARCHAR(500),
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: orders');

  // Order items table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='order_items' AND xtype='U')
    CREATE TABLE order_items (
      id INT IDENTITY(1,1) PRIMARY KEY,
      order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INT REFERENCES products(id),
      product_name NVARCHAR(200) NOT NULL,
      product_sku NVARCHAR(50),
      unit_price DECIMAL(12,2) NOT NULL,
      quantity INT NOT NULL,
      discount DECIMAL(12,2) DEFAULT 0,
      subtotal DECIMAL(15,2) NOT NULL,
      notes NVARCHAR(300),
      created_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: order_items');

  // Inventory / Ingredients table
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ingredients' AND xtype='U')
    CREATE TABLE ingredients (
      id INT IDENTITY(1,1) PRIMARY KEY,
      name NVARCHAR(150) NOT NULL,
      unit NVARCHAR(30) NOT NULL,
      quantity DECIMAL(12,3) DEFAULT 0,
      min_quantity DECIMAL(12,3) DEFAULT 0,
      cost_per_unit DECIMAL(12,2),
      supplier NVARCHAR(200),
      expiry_date DATE,
      notes NVARCHAR(500),
      is_active BIT DEFAULT 1,
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: ingredients');

  // Discounts / Coupons
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='discounts' AND xtype='U')
    CREATE TABLE discounts (
      id INT IDENTITY(1,1) PRIMARY KEY,
      code NVARCHAR(30) UNIQUE NOT NULL,
      name NVARCHAR(150) NOT NULL,
      type NVARCHAR(20) DEFAULT 'percent' CHECK (type IN ('percent','fixed')),
      value DECIMAL(12,2) NOT NULL,
      min_order DECIMAL(12,2) DEFAULT 0,
      max_uses INT,
      used_count INT DEFAULT 0,
      starts_at DATETIME2,
      expires_at DATETIME2,
      is_active BIT DEFAULT 1,
      deleted_at DATETIME2 NULL,
      created_by INT REFERENCES users(id),
      created_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: discounts');

  // Notifications
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='notifications' AND xtype='U')
    CREATE TABLE notifications (
      id INT IDENTITY(1,1) PRIMARY KEY,
      user_id INT REFERENCES users(id),
      title NVARCHAR(200) NOT NULL,
      message NVARCHAR(MAX) NOT NULL,
      type NVARCHAR(50) DEFAULT 'info',
      is_read BIT DEFAULT 0,
      link NVARCHAR(500),
      data NVARCHAR(MAX),
      created_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: notifications');

  // Audit Logs
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='audit_logs' AND xtype='U')
    CREATE TABLE audit_logs (
      id INT IDENTITY(1,1) PRIMARY KEY,
      user_id INT REFERENCES users(id),
      user_email NVARCHAR(150),
      action NVARCHAR(100) NOT NULL,
      entity NVARCHAR(50) NOT NULL,
      entity_id NVARCHAR(50),
      old_data NVARCHAR(MAX),
      new_data NVARCHAR(MAX),
      ip_address NVARCHAR(45),
      user_agent NVARCHAR(500),
      status NVARCHAR(20) DEFAULT 'success',
      error_message NVARCHAR(500),
      created_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: audit_logs');

  // Reviews
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='reviews' AND xtype='U')
    CREATE TABLE reviews (
      id INT IDENTITY(1,1) PRIMARY KEY,
      product_id INT REFERENCES products(id),
      customer_id INT REFERENCES customers(id),
      order_id INT REFERENCES orders(id),
      rating INT CHECK (rating BETWEEN 1 AND 5),
      comment NVARCHAR(MAX),
      is_approved BIT DEFAULT 0,
      deleted_at DATETIME2 NULL,
      created_at DATETIME2 DEFAULT GETDATE(),
      updated_at DATETIME2 DEFAULT GETDATE()
    )
  `);
  logger.info('✅ Table: reviews');

  // Create indexes
  await pool.request().query(`
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_products_category')
    CREATE INDEX idx_products_category ON products(category_id);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_products_sku')
    CREATE INDEX idx_products_sku ON products(sku);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_orders_customer')
    CREATE INDEX idx_orders_customer ON orders(customer_id);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_orders_status')
    CREATE INDEX idx_orders_status ON orders(status);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_orders_created')
    CREATE INDEX idx_orders_created ON orders(created_at);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_audit_user')
    CREATE INDEX idx_audit_user ON audit_logs(user_id);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_audit_entity')
    CREATE INDEX idx_audit_entity ON audit_logs(entity, entity_id);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='idx_notifications_user')
    CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
  `);
  logger.info('✅ Indexes created');
};

const runMigration = async () => {
  try {
    await connectDB();
    logger.info('Running database migrations...');
    await createTables();
    logger.info('✅ All migrations completed successfully');
    process.exit(0);
  } catch (err) {
    logger.error('Migration failed:', err);
    process.exit(1);
  }
};

if (require.main === module) {
  runMigration();
}

module.exports = { createTables };
