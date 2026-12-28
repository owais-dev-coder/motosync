import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { Brand } from '../components/Layout';
import { Alert, Eyebrow, Field } from '../components/ui';
import useForm from '../components/useForm';

const LINKS = [['', 'speedometer2', 'Dashboard'], ['/products', 'box-seam', 'Products'], ['/categories', 'tags', 'Categories'], ['/vehicles', 'car-front', 'Vehicles'],
  ['/compatibility', 'diagram-3', 'Compatibility'], ['/users', 'people', 'Users'], ['/orders', 'receipt', 'Orders'], ['/reviews', 'star', 'Reviews'], ['/inventory', 'clipboard-data', 'Inventory']];

export function AdminLogin() {
  const { user, signIn } = useApp();
  const [form, bind] = useForm({ email: '', password: '' });
  const [error, setError] = useState('');
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try { signIn(await api('/auth/admin-login', { method: 'POST', body: form })); }
    catch (err) { setError(err.message); }
  };
  return (
    <main className="admin-login">
      <motion.div className="panel glow" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
        <Brand /><br /><Eyebrow>Administration</Eyebrow><h1>Admin Sign In</h1>
        <Alert>{error}</Alert>
        <form className="form one" onSubmit={submit}>
          <Field label="Admin email" type="email" required {...bind('email')} />
          <Field label="Password" type="password" required {...bind('password')} />
          <button className="btn primary large">Sign In to Admin</button>
        </form>
        <p className="muted">Demo: <code>admin@motosync.local</code> / <code>Admin@123</code></p>
      </motion.div>
    </main>
  );
}

export default function AdminLayout({ children }) {
  const { user, logout } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  if (!user || user.role !== 'admin') return <Navigate to="/admin/login" replace />;

  return (
    <div className="admin">
      <aside className={open ? 'open' : ''}>
        <Brand />
        <Eyebrow>Administration</Eyebrow>
        <nav aria-label="Admin navigation">
          {LINKS.map(([path, icon, label]) => <NavLink key={label} to={`/admin${path}`} end={!path}><i className={`bi bi-${icon}`} /> {label}</NavLink>)}
        </nav>
        <Link to="/"><i className="bi bi-globe" /> View Website</Link>
        <Link to="/profile"><i className="bi bi-person" /> My Profile</Link>
        <button type="button" onClick={logout}><i className="bi bi-box-arrow-right" /> Sign Out</button>
      </aside>
      {open && <button type="button" className="backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <div className="admin-main">
        <header>
          <button type="button" className="burger" aria-label="Open admin menu" onClick={() => setOpen(true)}><i className="bi bi-list" /></button>
          <Eyebrow>MotoSync Control Center</Eyebrow>
          <span className="right"><strong>{user.name}</strong><small>Administrator</small></span>
        </header>
        <motion.main key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{children}</motion.main>
      </div>
    </div>
  );
}
