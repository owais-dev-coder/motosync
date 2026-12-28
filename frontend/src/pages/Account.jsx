import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { Alert, Eyebrow, Field, cap } from '../components/ui';
import useForm from '../components/useForm';

const Shell = ({ eyebrow, title, text, wide, children }) => (
  <section className={`wrap section ${wide ? 'narrow' : 'tiny'}`}>
    <motion.div className="panel glow" initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }}>
      <div className="center"><Eyebrow>{eyebrow}</Eyebrow><h1>{title}</h1><p className="muted">{text}</p></div>
      {children}
    </motion.div>
  </section>
);

export function Login() {
  const { user, signIn } = useApp();
  const location = useLocation();
  const [form, bind] = useForm({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={location.state?.from || (user.role === 'admin' ? '/admin' : '/profile')} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { signIn(await api('/auth/login', { method: 'POST', body: form })); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Shell eyebrow="Welcome back" title="Sign in to MotoSync" text="Access your garage, wishlist, orders and profile.">
      <Alert>{error}</Alert>
      <Alert type="success">{location.state?.message}</Alert>
      <form className="form one" onSubmit={submit}>
        <Field label="Email address" type="email" autoComplete="email" required {...bind('email')} />
        <Field label="Password" type="password" autoComplete="current-password" required {...bind('password')} />
        <button className="btn primary large" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'} <i className="bi bi-arrow-right" /></button>
      </form>
      <p className="center muted">New to MotoSync?</p>
      <Link className="btn block" to="/register">Create an account</Link>
      <div className="demo muted"><strong>Demo accounts</strong><br />Customer: <code>owais@example.com</code> / <code>Password@123</code><br />Admin: <code>admin@motosync.local</code> / <code>Admin@123</code></div>
    </Shell>
  );
}

export function Register() {
  const { user } = useApp();
  const navigate = useNavigate();
  const [form, bind] = useForm({ name: '', email: '', phone: '', city: '', address: '', password: '', password_confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/profile" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('/auth/register', { method: 'POST', body: form });
      navigate('/login', { state: { message: d.message } });
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Shell wide eyebrow="Create your account" title="Start your MotoSync garage" text="Save vehicles, manage orders and keep compatible parts close.">
      <Alert>{error}</Alert>
      <form className="form" onSubmit={submit}>
        <Field label="Full name" autoComplete="name" required {...bind('name')} />
        <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <Field label="Phone" {...bind('phone')} />
        <Field label="City" {...bind('city')} />
        <Field wide label="Address" {...bind('address')} />
        <Field label="Password" type="password" autoComplete="new-password" required {...bind('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" required {...bind('password_confirm')} />
        <button className="btn primary large wide" disabled={busy}>Create Account</button>
      </form>
      <p className="center muted">Already registered? <Link className="text-link" to="/login">Sign in</Link></p>
    </Shell>
  );
}

export function Profile() {
  const { user, signIn } = useApp();
  const [form, bind, setForm] = useForm({ name: user.name, phone: user.phone || '', city: user.city || '', address: user.address || '', new_password: '', confirm_password: '' });
  const [message, setMessage] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const d = await api('/auth/profile', { method: 'PUT', body: form });
      signIn(d);
      setForm((f) => ({ ...f, new_password: '', confirm_password: '' }));
      setMessage({ type: 'success', text: d.message });
    } catch (err) { setMessage({ type: 'error', text: err.message }); }
  };
  return (
    <section className="wrap section sidebar-layout">
      <aside className="panel center">
        <span className="avatar big">{user.name.charAt(0).toUpperCase()}</span>
        <Eyebrow>My Account</Eyebrow>
        <h2>{user.name}</h2>
        <p className="muted">{user.email}</p>
        <dl className="specs left"><dt>Role</dt><dd>{cap(user.role)}</dd><dt>Status</dt><dd>{cap(user.status)}</dd></dl>
        <Link className="btn block" to="/garage">My Garage</Link>
        {user.role === 'admin' && <Link className="btn primary block" to="/admin">Admin Dashboard</Link>}
      </aside>
      <div className="panel">
        <Eyebrow>Personal details</Eyebrow><h2>Profile settings</h2>
        {message && <Alert type={message.type}>{message.text}</Alert>}
        <form className="form" onSubmit={submit}>
          <Field label="Full name" {...bind('name')} />
          <Field label="Email" value={user.email} disabled />
          <Field label="Phone" {...bind('phone')} />
          <Field label="City" {...bind('city')} />
          <Field wide label="Address" {...bind('address')} />
          <Field label="New password" type="password" autoComplete="new-password" {...bind('new_password')} />
          <Field label="Confirm new password" type="password" autoComplete="new-password" {...bind('confirm_password')} />
          <button className="btn primary">Save Changes</button>
        </form>
      </div>
    </section>
  );
}
