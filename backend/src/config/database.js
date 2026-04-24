const sql = require('mssql');
const logger = require('../utils/logger');

const dbConfig = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME || 'tiem_banh_ngot_vien',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERT !== 'false',
    enableArithAbort: true,
  },
  pool: {
    max: 20,
    min: 2,
    idleTimeoutMillis: 30000,
  },
  connectionTimeout: 30000,
  requestTimeout: 30000,
};

let pool = null;

const connectDB = async () => {
  try {
    pool = await sql.connect(dbConfig);
    logger.info('✅ Connected to SQL Server successfully');
    return pool;
  } catch (err) {
    logger.error('❌ SQL Server connection failed:', err.message);
    throw err;
  }
};

const getPool = () => {
  if (!pool) throw new Error('Database pool not initialized. Call connectDB() first.');
  return pool;
};

const query = async (queryStr, params = {}) => {
  const request = getPool().request();
  Object.entries(params).forEach(([key, value]) => {
    request.input(key, value);
  });
  return await request.query(queryStr);
};

const closeDB = async () => {
  if (pool) {
    await pool.close();
    pool = null;
    logger.info('Database connection closed');
  }
};

module.exports = { connectDB, getPool, query, closeDB, sql };
