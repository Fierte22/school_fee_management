import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import {
  createFeeStructure,
  createPayment,
  createReceipt,
  createStudent,
  deleteFeeStructure,
  deletePayment,
  deleteReceipt,
  deleteStudent,
  getDailyPaymentReport,
  getSummaryReport,
  initializeDatabase,
  listFeeStructures,
  listPayments,
  listReceipts,
  listStudents,
  updateFeeStructure,
  updatePayment,
  updateReceipt,
  updateStudent,
} from './db.js';

const app = express();
const port = process.env.PORT || 4000;
const sessions = new Map();
const authUser = process.env.APP_USER || 'bursar';
const authPassword = process.env.APP_PASSWORD || 'admin123';

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'school-fee-api' });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (username !== authUser || password !== authPassword) {
    return res.status(401).json({ message: 'Invalid username or password.' });
  }

  const token = crypto.randomUUID();
  sessions.set(token, {
    username,
    createdAt: new Date().toISOString(),
  });

  return res.json({ token, user: { username } });
});

app.get('/api/session', (req, res) => {
  const token = readToken(req);
  const session = token ? sessions.get(token) : null;

  if (!session) {
    return res.status(401).json({ message: 'Session expired. Please log in again.' });
  }

  return res.json({ user: { username: session.username } });
});

app.post('/api/logout', (req, res) => {
  const token = readToken(req);
  if (token) {
    sessions.delete(token);
  }
  res.json({ loggedOut: true });
});

app.use('/api', requireSession);

app.get('/api/students', async (_req, res, next) => {
  try {
    res.json(await listStudents());
  } catch (error) {
    next(error);
  }
});

app.post('/api/students', async (req, res, next) => {
  try {
    res.status(201).json(await createStudent(req.body));
  } catch (error) {
    next(error);
  }
});

app.put('/api/students/:id', async (req, res, next) => {
  try {
    res.json(await updateStudent(req.params.id, req.body));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/students/:id', async (req, res, next) => {
  try {
    res.json(await deleteStudent(req.params.id));
  } catch (error) {
    next(error);
  }
});

app.get('/api/fees', async (_req, res, next) => {
  try {
    res.json(await listFeeStructures());
  } catch (error) {
    next(error);
  }
});

app.post('/api/fees', async (req, res, next) => {
  try {
    res.status(201).json(await createFeeStructure(req.body));
  } catch (error) {
    next(error);
  }
});

app.put('/api/fees/:id', async (req, res, next) => {
  try {
    res.json(await updateFeeStructure(req.params.id, req.body));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/fees/:id', async (req, res, next) => {
  try {
    res.json(await deleteFeeStructure(req.params.id));
  } catch (error) {
    next(error);
  }
});

app.get('/api/payments', async (_req, res, next) => {
  try {
    res.json(await listPayments());
  } catch (error) {
    next(error);
  }
});

app.post('/api/payments', async (req, res, next) => {
  try {
    res.status(201).json(await createPayment(req.body));
  } catch (error) {
    next(error);
  }
});

app.put('/api/payments/:id', async (req, res, next) => {
  try {
    res.json(await updatePayment(req.params.id, req.body));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/payments/:id', async (req, res, next) => {
  try {
    res.json(await deletePayment(req.params.id));
  } catch (error) {
    next(error);
  }
});

app.get('/api/receipts', async (_req, res, next) => {
  try {
    res.json(await listReceipts());
  } catch (error) {
    next(error);
  }
});

app.post('/api/receipts', async (req, res, next) => {
  try {
    res.status(201).json(await createReceipt(req.body));
  } catch (error) {
    next(error);
  }
});

app.put('/api/receipts/:id', async (req, res, next) => {
  try {
    res.json(await updateReceipt(req.params.id, req.body));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/receipts/:id', async (req, res, next) => {
  try {
    res.json(await deleteReceipt(req.params.id));
  } catch (error) {
    next(error);
  }
});

app.get('/api/reports/daily', async (req, res, next) => {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    res.json(await getDailyPaymentReport(date));
  } catch (error) {
    next(error);
  }
});

app.get('/api/reports/summary', async (_req, res, next) => {
  try {
    res.json(await getSummaryReport());
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  res.status(400).json({ message: error.message || 'Request failed' });
});

function readToken(req) {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function requireSession(req, res, next) {
  const token = readToken(req);

  if (!token || !sessions.has(token)) {
    return res.status(401).json({ message: 'Please log in to continue.' });
  }

  return next();
}

initializeDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`School fee API running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('Could not connect to XAMPP/MySQL database.');
    console.error(error.message);
    process.exit(1);
  });
