import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import './styles.css';

const api = axios.create({ baseURL: '/api' });
const today = new Date().toISOString().slice(0, 10);
const savedToken = localStorage.getItem('sfpms-token');

if (savedToken) {
  api.defaults.headers.common.Authorization = `Bearer ${savedToken}`;
}

function currency(value) {
  return new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function App() {
  const [session, setSession] = useState(() => savedToken ? { token: savedToken, user: null } : null);
  const [checkingSession, setCheckingSession] = useState(Boolean(savedToken));
  const [activePage, setActivePage] = useState('students');
  const [students, setStudents] = useState([]);
  const [fees, setFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [dailyReport, setDailyReport] = useState([]);
  const [summary, setSummary] = useState(null);
  const [reportDate, setReportDate] = useState(today);
  const [message, setMessage] = useState('');

  function setToken(token) {
    if (token) {
      localStorage.setItem('sfpms-token', token);
      api.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      localStorage.removeItem('sfpms-token');
      delete api.defaults.headers.common.Authorization;
    }
  }

  async function loadData(date = reportDate) {
    const [studentRes, feeRes, paymentRes, receiptRes, dailyRes, summaryRes] = await Promise.all([
      api.get('/students'),
      api.get('/fees'),
      api.get('/payments'),
      api.get('/receipts'),
      api.get('/reports/daily', { params: { date } }),
      api.get('/reports/summary'),
    ]);

    setStudents(studentRes.data);
    setFees(feeRes.data);
    setPayments(paymentRes.data);
    setReceipts(receiptRes.data);
    setDailyReport(dailyRes.data);
    setSummary(summaryRes.data);
  }

  useEffect(() => {
    if (!session?.token) {
      setCheckingSession(false);
      return;
    }

    api.get('/session')
      .then((response) => {
        setSession((current) => ({ ...current, user: response.data.user }));
        return loadData();
      })
      .catch(() => {
        setToken(null);
        setSession(null);
        setMessage('Session expired. Please log in again.');
      })
      .finally(() => setCheckingSession(false));
  }, [session?.token]);

  async function login(credentials) {
    try {
      const response = await api.post('/login', credentials);
      setToken(response.data.token);
      setSession(response.data);
      setMessage('');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Login failed.');
    }
  }

  async function logout() {
    try {
      await api.post('/logout');
    } finally {
      setToken(null);
      setSession(null);
      setStudents([]);
      setFees([]);
      setPayments([]);
      setReceipts([]);
      setDailyReport([]);
      setSummary(null);
      setActivePage('students');
      setMessage('Logged out successfully.');
    }
  }

  async function submit(endpoint, payload, successText) {
    try {
      await api.post(endpoint, payload);
      await loadData();
      setMessage(successText);
    } catch (error) {
      setMessage(error.response?.data?.message || 'The record could not be saved.');
    }
  }

  async function update(endpoint, payload, successText) {
    try {
      await api.put(endpoint, payload);
      await loadData();
      setMessage(successText);
    } catch (error) {
      setMessage(error.response?.data?.message || 'The record could not be updated.');
    }
  }

  async function remove(endpoint, successText) {
    try {
      await api.delete(endpoint);
      await loadData();
      setMessage(successText);
    } catch (error) {
      setMessage(error.response?.data?.message || 'The record could not be deleted.');
    }
  }

  async function changeReportDate(value) {
    setReportDate(value);
    const response = await api.get('/reports/daily', { params: { date: value } });
    setDailyReport(response.data);
  }

  const page = useMemo(() => {
    const props = { students, fees, payments, receipts, dailyReport, summary, reportDate, changeReportDate, submit, update, remove };
    return {
      students: <StudentsPage {...props} />,
      fees: <FeesPage {...props} />,
      payments: <PaymentsPage {...props} />,
      receipts: <ReceiptsPage {...props} />,
      reports: <ReportsPage {...props} />,
    }[activePage];
  }, [activePage, students, fees, payments, receipts, dailyReport, summary, reportDate]);

  if (checkingSession) {
    return (
      <main className="app-shell auth-shell">
        <p className="notice">Checking session...</p>
      </main>
    );
  }

  if (!session) {
    return <LoginPage message={message} onLogin={login} />;
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Group B</p>
          <h1>School Fee Payment Management System</h1>
        </div>
        <span className="badge">SFPMS</span>
      </header>

      <nav className="tabs" aria-label="Main pages">
        {[
          ['students', 'Students'],
          ['fees', 'Fee Structure'],
          ['payments', 'Payments'],
          ['receipts', 'Receipts'],
          ['reports', 'Reports'],
        ].map(([key, label]) => (
          <button className={activePage === key ? 'active' : ''} key={key} onClick={() => setActivePage(key)}>
            {label}
          </button>
        ))}
        <button className="logout-button" onClick={logout}>Logout</button>
      </nav>

      {message && <p className="notice">{message}</p>}
      {page}
    </main>
  );
}

function LoginPage({ message, onLogin }) {
  const [form, setForm] = useState({ username: 'bursar', password: '' });

  return (
    <main className="app-shell auth-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Group B</p>
          <h1>School Fee Payment Management System</h1>
        </div>
        <span className="badge">Login</span>
      </header>
      {message && <p className="notice">{message}</p>}
      <section className="login-panel">
        <Panel title="User Session">
          <Form onSubmit={() => onLogin(form)} submitLabel="Login">
            <Input name="username" label="Username" form={form} setForm={setForm} />
            <Input name="password" label="Password" type="password" form={form} setForm={setForm} />
          </Form>
        </Panel>
      </section>
    </main>
  );
}

function StudentsPage({ students, submit, update, remove }) {
  const emptyForm = { FullName: '', Class: '', ParentNames: '', PhoneNumber: '' };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  async function saveStudent() {
    if (editingId) {
      await update(`/students/${editingId}`, form, 'Student updated.');
      setEditingId(null);
    } else {
      await submit('/students', form, 'Student registered.');
    }
    setForm(emptyForm);
  }

  return (
    <section className="grid-page">
      <Panel title={editingId ? 'Edit Student' : 'Register Student'}>
        <Form onSubmit={saveStudent} submitLabel={editingId ? 'Update Record' : 'Save Record'}>
          <Input name="FullName" label="Full name" form={form} setForm={setForm} />
          <Input name="Class" label="Class" form={form} setForm={setForm} />
          <Input name="ParentName" label="Parent name" form={form} setForm={setForm} />
          <Input name="PhoneNumber" label="Phone number" form={form} setForm={setForm} />
          {editingId && <button className="secondary" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel Edit</button>}
        </Form>
      </Panel>
      <Panel title="Student Records">
        <DataTable
          columns={['StudentID', 'FullName', 'Class', 'ParentName', 'PhoneNumber']}
          rows={students}
          onEdit={(row) => {
            setEditingId(row.StudentID);
            setForm({
              FullName: row.FullName,
              Class: row.Class,
              ParentName: row.ParentName,
              PhoneNumber: row.PhoneNumber,
            });
          }}
          onDelete={(row) => remove(`/students/${row.StudentID}`, 'Student deleted.')}
        />
      </Panel>
    </section>
  );
}

function FeesPage({ fees, submit, update, remove }) {
  const emptyForm = { Class: '', Term: 'Term 1', TotalAmount: '', AcademicYear: '2026' };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  async function saveFee() {
    if (editingId) {
      await update(`/fees/${editingId}`, form, 'Fee structure updated.');
      setEditingId(null);
    } else {
      await submit('/fees', form, 'Fee structure saved.');
    }
    setForm(emptyForm);
  }

  return (
    <section className="grid-page">
      <Panel title={editingId ? 'Edit Fee Structure' : 'Create Fee Structure'}>
        <Form onSubmit={saveFee} submitLabel={editingId ? 'Update Record' : 'Save Record'}>
          <Input name="Class" label="Class" form={form} setForm={setForm} />
          <Input name="Term" label="Term" form={form} setForm={setForm} />
          <Input name="TotalAmount" label="Total amount" type="number" form={form} setForm={setForm} />
          <Input name="AcademicYear" label="Academic year" form={form} setForm={setForm} />
          {editingId && <button className="secondary" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel Edit</button>}
        </Form>
      </Panel>
      <Panel title="Fee Structures">
        <DataTable
          columns={['FeeID', 'Class', 'Term', 'TotalAmount', 'AcademicYear']}
          rows={fees}
          money={['TotalAmount']}
          onEdit={(row) => {
            setEditingId(row.FeeID);
            setForm({
              Class: row.Class,
              Term: row.Term,
              TotalAmount: row.TotalAmount,
              AcademicYear: row.AcademicYear,
            });
          }}
          onDelete={(row) => remove(`/fees/${row.FeeID}`, 'Fee structure deleted.')}
        />
      </Panel>
    </section>
  );
}

function PaymentsPage({ students, fees, payments, submit, update, remove }) {
  const emptyForm = { StudentID: '', FeeID: '', AmountPaid: '', PaymentDate: today };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  async function savePayment() {
    if (editingId) {
      await update(`/payments/${editingId}`, form, 'Payment updated and balance recalculated.');
      setEditingId(null);
    } else {
      await submit('/payments', form, 'Payment recorded and balance calculated.');
    }
    setForm(emptyForm);
  }

  return (
    <section className="grid-page">
      <Panel title={editingId ? 'Edit Payment' : 'Record Payment'}>
        <Form onSubmit={savePayment} submitLabel={editingId ? 'Update Record' : 'Save Record'}>
          <Select name="StudentID" label="Student" form={form} setForm={setForm} options={students.map((s) => [s.StudentID, `${s.FullName} - ${s.Class}`])} />
          <Select name="FeeID" label="Fee structure" form={form} setForm={setForm} options={fees.map((f) => [f.FeeID, `${f.Class} ${f.Term} ${f.AcademicYear} - ${currency(f.TotalAmount)}`])} />
          <Input name="AmountPaid" label="Amount paid" type="number" form={form} setForm={setForm} />
          <Input name="PaymentDate" label="Payment date" type="date" form={form} setForm={setForm} />
          {editingId && <button className="secondary" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel Edit</button>}
        </Form>
      </Panel>
      <Panel title="Payment Records">
        <DataTable
          columns={['PaymentID', 'StudentName', 'Class', 'AmountPaid', 'Balance', 'Status', 'PaymentDate']}
          rows={payments}
          money={['AmountPaid', 'Balance']}
          onEdit={(row) => {
            setEditingId(row.PaymentID);
            setForm({
              StudentID: row.StudentID,
              FeeID: row.FeeID,
              AmountPaid: row.AmountPaid,
              PaymentDate: row.PaymentDate,
            });
          }}
          onDelete={(row) => remove(`/payments/${row.PaymentID}`, 'Payment deleted.')}
        />
      </Panel>
    </section>
  );
}

function ReceiptsPage({ payments, receipts, submit, update, remove }) {
  const emptyForm = { PaymentID: '', IssuedDate: today, ReceivedBy: '' };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  async function saveReceipt() {
    if (editingId) {
      await update(`/receipts/${editingId}`, form, 'Receipt updated.');
      setEditingId(null);
    } else {
      await submit('/receipts', form, 'Receipt issued.');
    }
    setForm(emptyForm);
  }

  return (
    <section className="grid-page">
      <Panel title={editingId ? 'Edit Receipt' : 'Issue Receipt'}>
        <Form onSubmit={saveReceipt} submitLabel={editingId ? 'Update Record' : 'Save Record'}>
          <Select name="PaymentID" label="Payment" form={form} setForm={setForm} options={payments.map((p) => [p.PaymentID, `${p.StudentName} - ${currency(p.AmountPaid)}`])} />
          <Input name="IssuedDate" label="Issued date" type="date" form={form} setForm={setForm} />
          <Input name="ReceivedBy" label="Received by" form={form} setForm={setForm} />
          {editingId && <button className="secondary" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel Edit</button>}
        </Form>
      </Panel>
      <Panel title="Receipts">
        <DataTable
          columns={['ReceiptID', 'StudentName', 'Class', 'AmountPaid', 'IssuedDate', 'ReceivedBy']}
          rows={receipts}
          money={['AmountPaid']}
          onEdit={(row) => {
            setEditingId(row.ReceiptID);
            setForm({
              PaymentID: row.PaymentID,
              IssuedDate: row.IssuedDate,
              ReceivedBy: row.ReceivedBy,
            });
          }}
          onDelete={(row) => remove(`/receipts/${row.ReceiptID}`, 'Receipt deleted.')}
        />
      </Panel>
    </section>
  );
}

function ReportsPage({ dailyReport, summary, reportDate, changeReportDate }) {
  return (
    <section className="report-page">
      <div className="stats">
        <Stat label="Total paid" value={currency(summary?.TotalPaid)} />
        <Stat label="Outstanding" value={currency(summary?.TotalOutstanding)} />
        <Stat label="Cleared" value={summary?.ClearedCount || 0} />
        <Stat label="Owing" value={summary?.OwingCount || 0} />
      </div>
      <Panel title="Daily Payment Report">
        <label className="field compact">
          <span>Report date</span>
          <input type="date" value={reportDate} onChange={(event) => changeReportDate(event.target.value)} />
        </label>
        <DataTable
          columns={['StudentName', 'Class', 'AmountPaid', 'Balance', 'Status', 'PaymentDate']}
          rows={dailyReport}
          money={['AmountPaid', 'Balance']}
        />
      </Panel>
    </section>
  );
}

function Panel({ title, children }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Form({ children, onSubmit, submitLabel = 'Save Record' }) {
  return (
    <form
      className="record-form"
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit();
      }}
    >
      {children}
      <button className="primary" type="submit">{submitLabel}</button>
    </form>
  );
}

function Input({ name, label, type = 'text', form, setForm }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required type={type} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} />
    </label>
  );
}

function Select({ name, label, form, setForm, options }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select required value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })}>
        <option value="">Choooose...</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );
}

function DataTable({ columns, rows, money = [], onEdit, onDelete }) {
  const hasActions = onEdit || onDelete;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => <th key={column}>{column}</th>)}
            {hasActions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length + (hasActions ? 1 : 0)}>No records yet.</td></tr>
          ) : rows.map((row) => (
            <tr key={columns.map((column) => row[column]).join('-')}>
              {columns.map((column) => (
                <td key={column}>{money.includes(column) ? currency(row[column]) : row[column]}</td>
              ))}
              {hasActions && (
                <td>
                  <div className="actions">
                    {onEdit && <button type="button" onClick={() => onEdit(row)}>Edit</button>}
                    {onDelete && <button type="button" className="danger" onClick={() => onDelete(row)}>Delete</button>}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <article className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

createRoot(document.getElementById('root')).render(<App />);
