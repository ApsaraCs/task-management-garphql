const { getPool } = require('../config/db');
const { hashPassword, verifyPassword, signToken } = require('../utils/auth');

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    email: row.email,
    name: row.name,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    'SELECT id, email, name, created_at FROM users WHERE id = ? LIMIT 1',
    [id]
  );
  return mapUserRow(rows[0]);
}

async function findByEmail(email) {
  const pool = getPool();
  const [rows] = await pool.query(
    'SELECT id, email, password_hash, name, created_at FROM users WHERE email = ? LIMIT 1',
    [email.trim().toLowerCase()]
  );
  return rows[0] || null;
}

async function register({ email, password, name }) {
  const normalized = email.trim().toLowerCase();
  const existing = await findByEmail(normalized);
  if (existing) {
    const err = new Error('Email already registered');
    err.code = 'EMAIL_TAKEN';
    throw err;
  }
  const passwordHash = await hashPassword(password);
  const pool = getPool();
  const [result] = await pool.query(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    [normalized, passwordHash, name || null]
  );
  const user = await findById(result.insertId);
  const token = signToken({ sub: user.id });
  return { token, user };
}

async function login(email, password) {
  const row = await findByEmail(email);
  if (!row) {
    const err = new Error('Invalid email or password');
    err.code = 'AUTH_FAILED';
    throw err;
  }
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) {
    const err = new Error('Invalid email or password');
    err.code = 'AUTH_FAILED';
    throw err;
  }
  const user = mapUserRow(row);
  const token = signToken({ sub: user.id });
  return { token, user };
}

module.exports = {
  findById,
  findByEmail,
  register,
  login,
};
