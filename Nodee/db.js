import mysql from "mysql2";

const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "admin123",
  database: "myapp",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  port: 3306
}).promise();

console.log("✅ MySQL pool created successfully");

export default db;
