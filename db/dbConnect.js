// 환경변수 불러오기
require('dotenv').config();

// mysql 모듈 불러오기
const mysql = require('mysql2/promise');

// DB 연결 설정
const dbConfig = {
    host: process.env.DBHOST,
    port: Number(process.env.DBPORT) || 3306,
    user: process.env.DBUSER,
    password: process.env.DBPASSWD,
    database: process.env.DATABASE,
    connectionLimit: 5,
    dateStrings: true
};

// 클라우드 DB에서 SSL이 필요한 경우 적용
if (process.env.DB_SSL === 'true') {
    dbConfig.ssl = { rejectUnauthorized: false };
}

// 데이터베이스 연결 풀 생성
const connPool = mysql.createPool(dbConfig);

// 모듈 내보내기
module.exports = connPool;
