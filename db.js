const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');
const path = require('node:path');

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, hex] = stored.split(':');
  if (!salt || !/^[a-f0-9]{128}$/.test(hex || '')) return false;
  const expected = Buffer.from(hex, 'hex');
  return timingSafeEqual(expected, scryptSync(password, salt, expected.length));
}

const demo = !process.env.DBHOST;
let query;
if (!demo) {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: process.env.DBHOST,
    port: Number(process.env.DBPORT || 3306),
    user: process.env.DBUSER,
    password: process.env.DBPASSWD,
    database: process.env.DATABASE,
    charset: 'utf8mb4',
    dateStrings: true,
    connectionLimit: 5,
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
  });
  query = async (sql, params = []) => (await pool.execute(sql, params))[0];
} else {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(process.env.SQLITE_PATH || path.join(__dirname, 'mywebboard.sqlite'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      userid TEXT PRIMARY KEY, passwd TEXT NOT NULL, name TEXT NOT NULL,
      email TEXT NOT NULL, reg_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS board (
      idx INTEGER PRIMARY KEY AUTOINCREMENT, userid TEXT NOT NULL REFERENCES users(userid),
      title TEXT NOT NULL, content TEXT NOT NULL, hit INTEGER NOT NULL DEFAULT 0,
      reg_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('SELECT userid FROM users WHERE userid = ?').get('demo')) {
      db.prepare('INSERT INTO users (userid, passwd, name, email) VALUES (?, ?, ?, ?)')
        .run('demo', hashPassword('Week14-demo!'), '실습 계정', 'demo@example.com');
      const add = db.prepare('INSERT INTO board (userid, title, content) VALUES (?, ?, ?)');
      for (let number = 1; number <= 20; number += 1) {
        add.run('demo', `게시판 실습 예시 ${String(number).padStart(2, '0')}`,
          `14주차 게시판 목록과 페이지 이동을 확인하는 예시 글 ${number}번입니다.`);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  query = async (sql, params = []) => {
    const statement = db.prepare(sql);
    if (sql.startsWith('SELECT ')) return statement.all(...params);
    const result = statement.run(...params);
    return { insertId: result.lastInsertRowid, affectedRows: result.changes };
  };
}

module.exports = { demo, query, hashPassword, verifyPassword };
