const { getPool } = require('../config/db');

function mapTaskRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    status: row.status,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

async function getByIdForUser(taskId, userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    'SELECT id, user_id, title, description, status, created_at, updated_at FROM tasks WHERE id = ? AND user_id = ? LIMIT 1',
    [taskId, userId]
  );
  return mapTaskRow(rows[0]);
}

async function listForUser(userId, { status, search, limit = 20, pageNo = 1 }) {
  const pool = getPool();
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const requestedPage = Math.max(Number(pageNo) || 1, 1);

  const conditions = ['user_id = ?'];
  const params = [userId];

  if (status === 'PENDING' || status === 'COMPLETED') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (search && String(search).trim()) {
    const raw = String(search).trim();
    const escaped = raw.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    conditions.push('(title LIKE ? ESCAPE ? OR description LIKE ? ESCAPE ?)');
    const pattern = `%${escaped}%`;
    params.push(pattern, '\\', pattern, '\\');
  }

  const where = conditions.join(' AND ');

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM tasks WHERE ${where}`,
    params
  );
  const totalCount = Number(countRows[0]?.total) || 0;

  const total_page_count =
    totalCount === 0 ? 0 : Math.ceil(totalCount / safeLimit);
  const current_page =
    total_page_count === 0 ? 1 : Math.min(requestedPage, total_page_count);
  const skip = (current_page - 1) * safeLimit;

  const [rows] = await pool.query(
    `SELECT id, user_id, title, description, status, created_at, updated_at FROM tasks WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, safeLimit, skip]
  );

  return {
    tasks: rows.map(mapTaskRow),
    totalCount,
    total_page_count,
    current_page,
  };
}

async function create(userId, { title, description }) {
  const pool = getPool();
  const [result] = await pool.query(
    'INSERT INTO tasks (user_id, title, description, status) VALUES (?, ?, ?, ?)',
    [userId, title.trim(), description != null ? String(description) : null, 'PENDING']
  );
  return getByIdForUser(result.insertId, userId);
}

async function update(userId, taskId, { title, description, status }) {
  const existing = await getByIdForUser(taskId, userId);
  if (!existing) return null;

  const updates = [];
  const params = [];

  if (title !== undefined) {
    updates.push('title = ?');
    params.push(String(title).trim());
  }
  if (description !== undefined) {
    updates.push('description = ?');
    params.push(description === null ? null : String(description));
  }
  if (status !== undefined) {
    if (status !== 'PENDING' && status !== 'COMPLETED') {
      const err = new Error('Invalid status');
      err.code = 'INVALID_STATUS';
      throw err;
    }
    updates.push('status = ?');
    params.push(status);
  }

  if (updates.length === 0) {
    return existing;
  }

  params.push(taskId, userId);
  const pool = getPool();
  await pool.query(
    `UPDATE tasks SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
    params
  );
  return getByIdForUser(taskId, userId);
}

async function remove(userId, taskId) {
  const pool = getPool();
  const [result] = await pool.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
  return result.affectedRows > 0;
}

module.exports = {
  getByIdForUser,
  listForUser,
  create,
  update,
  remove,
};
