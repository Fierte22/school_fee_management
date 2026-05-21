import mysql from 'mysql2/promise';

const databaseName = process.env.DB_NAME || 'school_fee_payment';
const connectionConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
};

let pool;

export async function initializeDatabase() {
  const setupPool = mysql.createPool(connectionConfig);
  await setupPool.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\``);
  await setupPool.end();

  pool = mysql.createPool({
    ...connectionConfig,
    database: databaseName,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      StudentID INT AUTO_INCREMENT PRIMARY KEY,
      FullName VARCHAR(120) NOT NULL,
      Class VARCHAR(30) NOT NULL,
      ParentName VARCHAR(120) NOT NULL,
      PhoneNumber VARCHAR(30) NOT NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fee_structures (
      FeeID INT AUTO_INCREMENT PRIMARY KEY,
      Class VARCHAR(30) NOT NULL,
      Term VARCHAR(30) NOT NULL,
      TotalAmount DECIMAL(12, 2) NOT NULL,
      AcademicYear VARCHAR(20) NOT NULL,
      UNIQUE KEY unique_fee (Class, Term, AcademicYear)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS payments (
      PaymentID INT AUTO_INCREMENT PRIMARY KEY,
      StudentID INT NOT NULL,
      FeeID INT NOT NULL,
      AmountPaid DECIMAL(12, 2) NOT NULL,
      PaymentDate DATE NOT NULL,
      Balance DECIMAL(12, 2) NOT NULL,
      Status ENUM('Owing', 'Cleared') NOT NULL,
      CONSTRAINT fk_payment_student
        FOREIGN KEY (StudentID) REFERENCES students(StudentID)
        ON DELETE CASCADE,
      CONSTRAINT fk_payment_fee
        FOREIGN KEY (FeeID) REFERENCES fee_structures(FeeID)
        ON DELETE CASCADE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipts (
      ReceiptID INT AUTO_INCREMENT PRIMARY KEY,
      PaymentID INT NOT NULL UNIQUE,
      IssuedDate DATE NOT NULL,
      ReceivedBy VARCHAR(120) NOT NULL,
      CONSTRAINT fk_receipt_payment
        FOREIGN KEY (PaymentID) REFERENCES payments(PaymentID)
        ON DELETE CASCADE
    )
  `);

  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');
  if (total === 0) {
    await seedDatabase();
  }
}

async function seedDatabase() {
  await pool.query(
    `INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
     VALUES
      ('Aline Uwase', 'S1', 'Jean Uwase', '+250 788 111 222'),
      ('Samuel Ntwari', 'S2', 'Grace Ntwari', '+250 788 333 444'),
      ('Claudine Ineza', 'S3', 'Eric Ineza', '+250 788 555 666'),
      ('Patrick Mugisha', 'S1', 'Diane Mugisha', '+250 788 777 888')`
  );

  await pool.query(
    `INSERT INTO fee_structures (Class, Term, TotalAmount, AcademicYear)
     VALUES
      ('S1', 'Term 1', 150000, '2026'),
      ('S2', 'Term 1', 165000, '2026'),
      ('S3', 'Term 1', 180000, '2026')`
  );
}

export async function listStudents() {
  const [rows] = await pool.query('SELECT * FROM students ORDER BY Class, FullName');
  return rows;
}

export async function createStudent({ FullName, Class, ParentName, PhoneNumber }) {
  const [result] = await pool.query(
    `INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
     VALUES (?, ?, ?, ?)`,
    [FullName, Class, ParentName, PhoneNumber]
  );
  const [[student]] = await pool.query('SELECT * FROM students WHERE StudentID = ?', [result.insertId]);
  return student;
}

export async function updateStudent(id, { FullName, Class, ParentName, PhoneNumber }) {
  await pool.query(
    `UPDATE students
     SET FullName = ?, Class = ?, ParentName = ?, PhoneNumber = ?
     WHERE StudentID = ?`,
    [FullName, Class, ParentName, PhoneNumber, id]
  );
  const [[student]] = await pool.query('SELECT * FROM students WHERE StudentID = ?', [id]);
  return student;
}

export async function deleteStudent(id) {
  const [result] = await pool.query('DELETE FROM students WHERE StudentID = ?', [id]);
  return { deleted: result.affectedRows > 0 };
}

export async function listFeeStructures() {
  const [rows] = await pool.query('SELECT * FROM fee_structures ORDER BY AcademicYear DESC, Term, Class');
  return rows;
}

export async function createFeeStructure({ Class, Term, TotalAmount, AcademicYear }) {
  const [result] = await pool.query(
    `INSERT INTO fee_structures (Class, Term, TotalAmount, AcademicYear)
     VALUES (?, ?, ?, ?)`,
    [Class, Term, Number(TotalAmount), AcademicYear]
  );
  const [[fee]] = await pool.query('SELECT * FROM fee_structures WHERE FeeID = ?', [result.insertId]);
  return fee;
}

export async function updateFeeStructure(id, { Class, Term, TotalAmount, AcademicYear }) {
  await pool.query(
    `UPDATE fee_structures
     SET Class = ?, Term = ?, TotalAmount = ?, AcademicYear = ?
     WHERE FeeID = ?`,
    [Class, Term, Number(TotalAmount), AcademicYear, id]
  );
  const [[fee]] = await pool.query('SELECT * FROM fee_structures WHERE FeeID = ?', [id]);
  return fee;
}

export async function deleteFeeStructure(id) {
  const [result] = await pool.query('DELETE FROM fee_structures WHERE FeeID = ?', [id]);
  return { deleted: result.affectedRows > 0 };
}

export async function listPayments() {
  const [rows] = await pool.query(`
    SELECT
      p.*,
      DATE_FORMAT(p.PaymentDate, '%Y-%m-%d') AS PaymentDate,
      s.FullName AS StudentName,
      s.Class,
      f.Term,
      f.TotalAmount,
      f.AcademicYear
    FROM payments p
    JOIN students s ON s.StudentID = p.StudentID
    JOIN fee_structures f ON f.FeeID = p.FeeID
    ORDER BY p.PaymentDate DESC, p.PaymentID DESC
  `);
  return rows;
}

export async function createPayment({ StudentID, FeeID, AmountPaid, PaymentDate }) {
  const [[fee]] = await pool.query('SELECT TotalAmount FROM fee_structures WHERE FeeID = ?', [FeeID]);
  if (!fee) {
    throw new Error('Fee structure was not found.');
  }

  const paid = Number(AmountPaid);
  const balance = Math.max(Number(fee.TotalAmount) - paid, 0);
  const status = balance > 0 ? 'Owing' : 'Cleared';

  const [result] = await pool.query(
    `INSERT INTO payments (StudentID, FeeID, AmountPaid, PaymentDate, Balance, Status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [StudentID, FeeID, paid, PaymentDate, balance, status]
  );

  const [[payment]] = await pool.query('SELECT * FROM payments WHERE PaymentID = ?', [result.insertId]);
  return payment;
}

export async function updatePayment(id, { StudentID, FeeID, AmountPaid, PaymentDate }) {
  const [[fee]] = await pool.query('SELECT TotalAmount FROM fee_structures WHERE FeeID = ?', [FeeID]);
  if (!fee) {
    throw new Error('Fee structure was not found.');
  }

  const paid = Number(AmountPaid);
  const balance = Math.max(Number(fee.TotalAmount) - paid, 0);
  const status = balance > 0 ? 'Owing' : 'Cleared';

  await pool.query(
    `UPDATE payments
     SET StudentID = ?, FeeID = ?, AmountPaid = ?, PaymentDate = ?, Balance = ?, Status = ?
     WHERE PaymentID = ?`,
    [StudentID, FeeID, paid, PaymentDate, balance, status, id]
  );

  const [[payment]] = await pool.query('SELECT * FROM payments WHERE PaymentID = ?', [id]);
  return payment;
}

export async function deletePayment(id) {
  const [result] = await pool.query('DELETE FROM payments WHERE PaymentID = ?', [id]);
  return { deleted: result.affectedRows > 0 };
}

export async function createReceipt({ PaymentID, IssuedDate, ReceivedBy }) {
  const [result] = await pool.query(
    `INSERT INTO receipts (PaymentID, IssuedDate, ReceivedBy)
     VALUES (?, ?, ?)`,
    [PaymentID, IssuedDate, ReceivedBy]
  );

  const [[receipt]] = await pool.query(
    `SELECT r.*, DATE_FORMAT(r.IssuedDate, '%Y-%m-%d') AS IssuedDate, p.AmountPaid, s.FullName AS StudentName
     FROM receipts r
     JOIN payments p ON p.PaymentID = r.PaymentID
     JOIN students s ON s.StudentID = p.StudentID
     WHERE r.ReceiptID = ?`,
    [result.insertId]
  );
  return receipt;
}

export async function updateReceipt(id, { PaymentID, IssuedDate, ReceivedBy }) {
  await pool.query(
    `UPDATE receipts
     SET PaymentID = ?, IssuedDate = ?, ReceivedBy = ?
     WHERE ReceiptID = ?`,
    [PaymentID, IssuedDate, ReceivedBy, id]
  );

  const [[receipt]] = await pool.query('SELECT * FROM receipts WHERE ReceiptID = ?', [id]);
  return receipt;
}

export async function deleteReceipt(id) {
  const [result] = await pool.query('DELETE FROM receipts WHERE ReceiptID = ?', [id]);
  return { deleted: result.affectedRows > 0 };
}

export async function listReceipts() {
  const [rows] = await pool.query(`
    SELECT
      r.*,
      DATE_FORMAT(r.IssuedDate, '%Y-%m-%d') AS IssuedDate,
      p.AmountPaid,
      DATE_FORMAT(p.PaymentDate, '%Y-%m-%d') AS PaymentDate,
      s.FullName AS StudentName,
      s.Class
    FROM receipts r
    JOIN payments p ON p.PaymentID = r.PaymentID
    JOIN students s ON s.StudentID = p.StudentID
    ORDER BY r.IssuedDate DESC, r.ReceiptID DESC
  `);
  return rows;
}

export async function getDailyPaymentReport(date) {
  const [rows] = await pool.query(
    `SELECT
      s.FullName AS StudentName,
      s.Class,
      p.AmountPaid,
      p.Balance,
      p.Status,
      DATE_FORMAT(p.PaymentDate, '%Y-%m-%d') AS PaymentDate
    FROM payments p
    JOIN students s ON s.StudentID = p.StudentID
    WHERE p.PaymentDate = ?
    ORDER BY s.Class, s.FullName`,
    [date]
  );
  return rows;
}

export async function getSummaryReport() {
  const [[summary]] = await pool.query(`
    SELECT
      COUNT(*) AS PaymentCount,
      COALESCE(SUM(AmountPaid), 0) AS TotalPaid,
      COALESCE(SUM(Balance), 0) AS TotalOutstanding,
      COALESCE(SUM(CASE WHEN Status = 'Cleared' THEN 1 ELSE 0 END), 0) AS ClearedCount,
      COALESCE(SUM(CASE WHEN Status = 'Owing' THEN 1 ELSE 0 END), 0) AS OwingCount
    FROM payments
  `);
  return summary;
}
