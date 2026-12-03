const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { ensureAdditionalModules } = require('./migrations');

function buildConnectionConfig(options = {}) {
  const rawUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  const forceSsl =
    process.env.MYSQL_SSL === 'true' ||
    (rawUrl && (/ssl-mode=(REQUIRED|VERIFY_CA|VERIFY_IDENTITY)/i.test(rawUrl) || /[?&]ssl=/i.test(rawUrl)));

  const sslConfig = forceSsl
    ? {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true',
      }
    : undefined;

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || process.env.MYSQL_DATABASE || 'novashop_ia',
      ssl: sslConfig,
      decimalNumbers: true,
      dateStrings: true,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      multipleStatements: Boolean(options.multipleStatements),
    };
  }

  return {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'novashop_ia',
    ssl: sslConfig,
    decimalNumbers: true,
    dateStrings: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: Boolean(options.multipleStatements),
  };
}

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool(buildConnectionConfig());
  }
  return pool;
}

async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

async function withTransaction(callback) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Carga database/schema.sql adaptándolo a bases de datos administradas en la nube
 * (Aiven, Railway, TiDB, etc.), donde la BD ya viene creada y asignada.
 */
function loadPortableSchemaSql() {
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  const raw = fs.readFileSync(schemaPath, 'utf8');

  return raw
    .replace(/CREATE DATABASE IF NOT EXISTS[\s\S]*?;/gi, '')
    .replace(/^\s*USE\s+[^;]+;\s*$/gim, '');
}

async function initializeDatabase({ force = false } = {}) {
  const config = buildConnectionConfig({ multipleStatements: true });
  const targetDb = config.database;

  // Conexión inicial sin fijar BD solo si no se usa managed DB, o directo si ya existe
  let connection;
  try {
    connection = await mysql.createConnection(config);
  } catch (err) {
    if (err.code === 'ER_BAD_DB_ERROR') {
      const { database, ...withoutDb } = config;
      const bootstrapConn = await mysql.createConnection(withoutDb);
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${targetDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      await bootstrapConn.end();
      connection = await mysql.createConnection(config);
    } else {
      throw err;
    }
  }

  try {
    if (!force) {
      const [tables] = await connection.query(
        `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'clientes'`,
        [targetDb]
      );
      if (tables.length > 0) {
        const migrated = await ensureAdditionalModules(connection);
        return {
          initialized: false,
          reason: 'already_exists',
          database: targetDb,
          migrated,
        };
      }
    }

    const sql = loadPortableSchemaSql();
    await connection.query(sql);
    return { initialized: true, database: targetDb, migrated: [] };
  } finally {
    await connection.end();
  }
}

module.exports = {
  getPool,
  query,
  withTransaction,
  initializeDatabase,
  buildConnectionConfig,
};
