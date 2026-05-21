CREATE DATABASE IF NOT EXISTS school_fee_payment;
USE school_fee_payment;

CREATE TABLE IF NOT EXISTS students (
  StudentID INT AUTO_INCREMENT PRIMARY KEY,
  FullName VARCHAR(120) NOT NULL,
  Class VARCHAR(30) NOT NULL,
  ParentName VARCHAR(120) NOT NULL,
  PhoneNumber VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS fee_structures (
  FeeID INT AUTO_INCREMENT PRIMARY KEY,
  Class VARCHAR(30) NOT NULL,
  Term VARCHAR(30) NOT NULL,
  TotalAmount DECIMAL(12, 2) NOT NULL,
  AcademicYear VARCHAR(20) NOT NULL,
  UNIQUE KEY unique_fee (Class, Term, AcademicYear)
);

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
);

CREATE TABLE IF NOT EXISTS receipts (
  ReceiptID INT AUTO_INCREMENT PRIMARY KEY,
  PaymentID INT NOT NULL UNIQUE,
  IssuedDate DATE NOT NULL,
  ReceivedBy VARCHAR(120) NOT NULL,
  CONSTRAINT fk_receipt_payment
    FOREIGN KEY (PaymentID) REFERENCES payments(PaymentID)
    ON DELETE CASCADE
);

INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
SELECT 'Aline Uwase', 'S1', 'Jean Uwase', '+250 788 111 222'
WHERE NOT EXISTS (SELECT 1 FROM students);

INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
SELECT 'Samuel Ntwari', 'S2', 'Grace Ntwari', '+250 788 333 444'
WHERE NOT EXISTS (SELECT 1 FROM students WHERE FullName = 'Samuel Ntwari');

INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
SELECT 'Claudine Ineza', 'S3', 'Eric Ineza', '+250 788 555 666'
WHERE NOT EXISTS (SELECT 1 FROM students WHERE FullName = 'Claudine Ineza');

INSERT INTO students (FullName, Class, ParentName, PhoneNumber)
SELECT 'Patrick Mugisha', 'S1', 'Diane Mugisha', '+250 788 777 888'
WHERE NOT EXISTS (SELECT 1 FROM students WHERE FullName = 'Patrick Mugisha');

INSERT IGNORE INTO fee_structures (Class, Term, TotalAmount, AcademicYear)
VALUES
  ('S1', 'Term 1', 150000, '2026'),
  ('S2', 'Term 1', 165000, '2026'),
  ('S3', 'Term 1', 180000, '2026');
