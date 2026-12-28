import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useInView } from 'framer-motion';

export const money = (v, decimals = 0) =>
  `Rs. ${Number(v || 0).toLocaleString('en-PK', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
export const date = (v, time = false) =>
  new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...(time && { hour: '2-digit', minute: '2-digit', hour12: true }) });
export const cap = (v) => String(v || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const PAYMENT = { cod: 'Cash on Delivery', bank_transfer: 'Bank Transfer', card: 'Card Payment' };

const ICONS = { brake: 'bi-disc', filter: 'bi-funnel', electrical: 'bi-lightning-charge', lighting: 'bi-lightbulb', suspension: 'bi-arrows-vertical', cooling: 'bi-thermometer-half' };
const kind = (name = '') => Object.keys(ICONS).find((k) => name.toLowerCase().includes(k));
export const categoryIcon = (name) => ICONS[kind(name)] || 'bi-gear-wide-connected';
export const visualClass = (name) => `visual visual-${kind(name) || 'engine'}`;

export const Reveal = ({ children, delay = 0, className, ...rest }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }} {...rest}>
    {children}
  </motion.div>
);

export const Eyebrow = ({ children }) => <span className="eyebrow">{children}</span>;

export const PageHero = ({ eyebrow, title, accent, text, children }) => (
  <header className="page-hero">
    <div className="wrap">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title} {accent && <span className="accent">{accent}</span>}</h1>
        {text && <p className="muted">{text}</p>}
        {children}
      </motion.div>
    </div>
  </header>
);

export const Empty = ({ icon = 'bi-box-seam', title, text, to, action, children }) => (
  <motion.div className="empty" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
    <i className={`bi ${icon}`} />
    <h2>{title}</h2>
    {text && <p className="muted">{text}</p>}
    {to && <Link className="btn primary" to={to}>{action}</Link>}
    {children}
  </motion.div>
);

export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />;

/** Loading/error gate for useFetch results. */
export function Load({ q, notFound, children }) {
  if (q.data && !q.stale) return children(q.data);
  if (q.error) {
    return <section className="section wrap">{q.error.status === 404 && notFound
      ? notFound
      : <Empty icon="bi-wifi-off" title={q.error.message}><button className="btn primary" onClick={q.reload}>Try again</button></Empty>}</section>;
  }
  return <Spinner />;
}

export const Stars = ({ value }) => (
  <span className="stars" aria-label={`${Math.round(value)} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => <i key={i} className={`bi ${i <= Math.round(value) ? 'bi-star-fill' : 'bi-star'}`} />)}
  </span>
);

export const StockBadge = ({ product }) => {
  const stock = Number(product.stock_quantity);
  const [cls, label] = stock <= 0 ? ['bad', 'Out of stock']
    : stock <= Number(product.low_stock_threshold ?? 0) ? ['warn', 'Low stock'] : ['good', 'In stock'];
  return <span className={`badge ${cls}`}>{label}</span>;
};

export const Status = ({ value }) => <span className={`badge status-${value}`}>{cap(value)}</span>;

export const Field = ({ label, wide, as = 'input', children, ...props }) => {
  const Tag = as;
  return (
    <label className={`field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      <Tag {...props}>{children}</Tag>
    </label>
  );
};

export const Alert = ({ type = 'error', children }) => (children
  ? <motion.div role="alert" className={`alert ${type}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>{children}</motion.div>
  : null);

/** Number that counts up when scrolled into view. */
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString() }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!seen) return undefined;
    const controls = animate(0, Number(value), { duration: 1.1, onUpdate: setShown });
    return () => controls.stop();
  }, [seen, value]);
  return <span ref={ref}>{format(shown)}</span>;
}

/** Pointer-following 3D tilt (mouse only). */
export const tilt = {
  onPointerMove(e) {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = e.currentTarget;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-6px)`;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  },
  onPointerLeave(e) { e.currentTarget.style.transform = ''; },
};
