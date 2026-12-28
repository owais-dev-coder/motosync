import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { qs, useFetch } from '../api';
import { useApp } from '../context/AppContext';
import { CountUp, Eyebrow, Load, Stars, Status, cap, date, money } from '../components/ui';
import { Filters, Head, Table, options, useAction } from './common';

const ORDER = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAY = ['pending', 'paid', 'failed', 'refunded'];

export function Dashboard() {
  const q = useFetch('/admin/dashboard');
  return (
    <>
      <Head eyebrow="Overview" title="Good to see you back." text="Monitor MotoSync’s catalog, customers, orders and product health from one place."><Link className="btn" to="/shop">View Store</Link></Head>
      <Load q={q}>{({ stats, recentOrders, lowStock, recentReviews, topCategories }) => {
        const max = Math.max(1, ...topCategories.map((c) => c.product_count));
        const cards = [['box-seam', 'Total Products', stats.products, 'Catalog records', '/admin/products'], ['people', 'Customers', stats.users, 'Customer accounts', '/admin/users'],
          ['receipt', 'Total Orders', stats.orders, 'All order records', '/admin/orders'], ['cash-coin', 'Revenue', stats.revenue, 'Excluding cancelled orders', '/admin/orders'],
          ['exclamation-triangle', 'Low Stock', stats.low_stock, 'products need attention', '/admin/inventory'], ['star', 'Pending Reviews', stats.pending_reviews, 'waiting for moderation', '/admin/reviews']];
        return (
          <>
            <div className="grid three">
              {cards.map(([icon, label, value, note, to], i) => (
                <motion.div key={label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                  <Link className="card stat" to={to}><i className={`bi bi-${icon}`} /><small>{label}</small>
                    <strong><CountUp value={value} format={label === 'Revenue' ? (v) => money(v, 2) : undefined} /></strong><span className="muted">{note}</span></Link>
                </motion.div>
              ))}
            </div>
            <div className="grid two section">
              <div className="panel"><Eyebrow>Catalog mix</Eyebrow><h2>Top categories</h2>
                {topCategories.map((c) => <div key={c.name}><div className="sum-row"><span>{c.name}</span><strong>{c.product_count}</strong></div><div className="meter"><motion.i initial={{ width: 0 }} animate={{ width: `${(c.product_count / max) * 100}%` }} transition={{ duration: 0.9 }} /></div></div>)}
              </div>
              <div className="panel"><Eyebrow>Inventory</Eyebrow><h2>Low stock</h2>
                {!lowStock.length && <p className="muted">All active products are above their low-stock threshold.</p>}
                {lowStock.map((p) => <div className="sum-row" key={p.id}><span>{p.name}<small>{p.brand}</small></span><span className={`badge ${p.stock_quantity === 0 ? 'bad' : 'warn'}`}>{p.stock_quantity} left</span></div>)}
                <Link className="text-link" to="/admin/inventory">Inventory</Link>
              </div>
            </div>
            <div className="section-head"><div><Eyebrow>Commerce</Eyebrow><h2>Recent orders</h2></div><Link className="text-link" to="/admin/orders">View all</Link></div>
            <Table columns={['Order', 'Customer', 'Status', 'Total', 'Date']} rows={recentOrders} empty="No orders yet.">
              {(o) => <tr key={o.id}><td><Link to={`/admin/orders/${o.id}`}><strong>#{o.order_number}</strong></Link></td><td>{o.customer_name}</td><td><Status value={o.status} /></td><td>{money(o.total_amount, 2)}</td><td>{date(o.placed_at)}</td></tr>}
            </Table>
            <div className="section-head"><div><Eyebrow>Moderation</Eyebrow><h2>Recent reviews</h2></div><Link className="text-link" to="/admin/reviews">Manage reviews</Link></div>
            <Table columns={['Product', 'Customer', 'Rating', 'Review', 'Status', 'Date']} rows={recentReviews} empty="No reviews yet.">
              {(r) => <tr key={r.id}><td><strong>{r.product_name}</strong></td><td>{r.user_name}</td><td><Stars value={r.rating} /></td><td>{r.review_text || 'No written review.'}</td><td><Status value={r.status} /></td><td>{date(r.created_at)}</td></tr>}
            </Table>
          </>
        );
      }}</Load>
    </>
  );
}

export function Users() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/users${qs(filters)}`);
  const act = useAction(q.reload);
  const { user } = useApp();
  return (
    <>
      <Head eyebrow="Accounts" title="Users" text="Manage customer/admin roles and account status." />
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Search name or email'], ['role', 'All roles', options(['customer', 'admin'])]]} />
      <Load q={q}>{({ items }) => (
        <Table columns={['User', 'Contact', 'Role', 'Status', 'Actions']} rows={items} empty="No users found.">
          {(u) => (
            <tr key={u.id}>
              <td><strong>{u.name}</strong><small>{u.email}</small></td>
              <td>{u.phone || '—'}<small>{u.city || '—'}</small></td>
              <td><select aria-label="Role" value={u.role} disabled={u.id === user.id} onChange={(e) => act(`/users/${u.id}`, 'PUT', { role: e.target.value })}><option value="customer">Customer</option><option value="admin">Admin</option></select></td>
              <td><Status value={u.status} /></td>
              <td><select aria-label="Status" value={u.status} disabled={u.id === user.id} onChange={(e) => act(`/users/${u.id}`, 'PUT', { status: e.target.value })}>{['active', 'inactive', 'blocked'].map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select></td>
            </tr>
          )}
        </Table>
      )}</Load>
    </>
  );
}

function OrderRow({ order, act }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [payment, setPayment] = useState(order.payment_status);
  const save = async (e) => { e.preventDefault(); if (await act(`/orders/${order.id}`, 'PUT', { status, payment_status: payment })) setOpen(false); };
  return (
    <tr>
      <td><strong>#{order.order_number}</strong><small>{cap(order.payment_method)}</small></td>
      <td><strong>{order.user_name}</strong><small>{order.user_email}</small></td>
      <td>{money(order.total_amount)}</td><td><Status value={order.status} /></td><td>{cap(order.payment_status)}</td><td>{date(order.placed_at)}</td>
      <td>
        <div className="actions nowrap"><Link className="btn small" to={`/admin/orders/${order.id}`}>View</Link><button className="btn small" onClick={() => setOpen(!open)}>Update</button></div>
        {open && (
          <motion.form className="form one" onSubmit={save} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
            <select aria-label="Order status" value={status} onChange={(e) => setStatus(e.target.value)}>{ORDER.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select>
            <select aria-label="Payment status" value={payment} onChange={(e) => setPayment(e.target.value)}>{PAY.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select>
            <button className="btn small primary">Save</button>
          </motion.form>
        )}
      </td>
    </tr>
  );
}

export function Orders() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/orders${qs(filters)}`);
  const act = useAction(q.reload);
  return (
    <>
      <Head eyebrow="Sales management" title="Orders" text="Review customer orders and manage fulfillment/payment status." />
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Order number, customer name or email'], ['status', 'All statuses', options(ORDER)]]} />
      <Load q={q}>{({ items }) => (
        <Table columns={['Order', 'Customer', 'Total', 'Status', 'Payment', 'Date', 'Actions']} rows={items} empty="No orders found.">
          {(o) => <OrderRow key={o.id} order={o} act={act} />}
        </Table>
      )}</Load>
    </>
  );
}

export function OrderView() {
  const { id } = useParams();
  const q = useFetch(`/admin/orders/${id}`);
  return (
    <Load q={q}>{({ order, items }) => (
      <>
        <Head eyebrow="Order review" title={`#${order.order_number}`} text={`Placed ${date(order.placed_at, true)}`}><Link className="btn" to="/admin/orders"><i className="bi bi-arrow-left" /> Back to Orders</Link></Head>
        <div className="summary-layout">
          <div>
            <Table columns={['Product', 'Part #', 'Qty', 'Unit', 'Total']} rows={items} empty="No items.">
              {(i) => <tr key={i.id}><td><strong>{i.product_name}</strong></td><td>{i.part_number || '—'}</td><td>{i.quantity}</td><td>{money(i.unit_price)}</td><td>{money(i.line_total)}</td></tr>}
            </Table>
            <div className="panel">
              <div className="sum-row"><span>Subtotal</span><strong>{money(order.subtotal)}</strong></div>
              <div className="sum-row"><span>Shipping</span><strong>{order.shipping_fee > 0 ? money(order.shipping_fee) : 'Free'}</strong></div>
              <div className="sum-row"><span>Discount</span><strong>{money(order.discount)}</strong></div>
              <div className="sum-row total"><span>Grand Total</span><strong>{money(order.total_amount)}</strong></div>
            </div>
          </div>
          <aside>
            <div className="panel"><Eyebrow>Customer</Eyebrow><h3>{order.customer_name}</h3><p className="muted">{order.customer_email}<br />{order.customer_phone}</p></div>
            <div className="panel"><Eyebrow>Delivery</Eyebrow><h3>{order.shipping_name}</h3><p className="muted">{order.shipping_phone}<br />{order.shipping_address}, {order.shipping_city}</p></div>
            <div className="panel"><Eyebrow>Payment</Eyebrow><h3>{cap(order.payment_method)}</h3><p className="muted">Status: <Status value={order.payment_status} /></p></div>
            {order.notes && <div className="panel"><Eyebrow>Order notes</Eyebrow><p className="muted pre">{order.notes}</p></div>}
          </aside>
        </div>
      </>
    )}</Load>
  );
}

export function Reviews() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/reviews${qs(filters)}`);
  const act = useAction(q.reload);
  return (
    <>
      <Head eyebrow="Customer feedback" title="Reviews" text="Moderate customer reviews before they become public." />
      <Filters value={filters} onApply={setFilters} fields={[['status', 'All statuses', options(['pending', 'approved', 'rejected'])]]} />
      <Load q={q}>{({ items }) => (
        <Table columns={['Product', 'Customer', 'Rating', 'Review', 'Status', 'Date', 'Actions']} rows={items} empty="No reviews found.">
          {(r) => (
            <tr key={r.id}>
              <td><strong>{r.product_name}</strong><small>{r.part_number}</small></td>
              <td><strong>{r.user_name}</strong><small>{r.user_email}</small></td>
              <td><Stars value={r.rating} /></td><td className="pre review-cell">{r.review_text || 'No written review.'}</td><td><Status value={r.status} /></td><td>{date(r.created_at)}</td>
              <td><div className="actions">
                {[['approved', 'Approve'], ['rejected', 'Reject'], ['pending', 'Pending']].filter(([s]) => s !== r.status).map(([s, label]) => <button key={s} className="btn small" onClick={() => act(`/reviews/${r.id}`, 'PUT', { status: s })}>{label}</button>)}
                <button className="btn small danger" onClick={() => act(`/reviews/${r.id}`, 'DELETE', undefined, 'Delete this review permanently?')}>Delete</button>
              </div></td>
            </tr>
          )}
        </Table>
      )}</Load>
    </>
  );
}

function StockRow({ p, act }) {
  const [stock, setStock] = useState(p.stock_quantity);
  const [threshold, setThreshold] = useState(p.low_stock_threshold);
  const out = p.stock_quantity === 0;
  const low = !out && p.stock_quantity <= p.low_stock_threshold;
  return (
    <tr>
      <td><strong>{p.name}</strong><small>{p.brand} · {p.part_number}</small></td>
      <td>{p.category_name || 'Uncategorized'}</td>
      <td><span className={`badge ${out ? 'bad' : low ? 'warn' : 'good'}`}>{p.stock_quantity}</span><small>{out ? 'Out of stock' : low ? 'Low stock' : 'Available'}</small></td>
      <td>{p.low_stock_threshold}</td><td>{cap(p.status)}</td>
      <td><form className="actions nowrap" onSubmit={(e) => { e.preventDefault(); act(`/inventory/${p.id}`, 'PUT', { stock_quantity: stock, low_stock_threshold: threshold }); }}>
        <input className="tiny-input" type="number" min="0" required aria-label="Stock quantity" value={stock} onChange={(e) => setStock(e.target.value)} />
        <input className="tiny-input" type="number" min="0" required aria-label="Low stock threshold" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
        <button className="btn small">Save</button>
      </form></td>
    </tr>
  );
}

export function Inventory() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/inventory${qs(filters)}`);
  const act = useAction(q.reload);
  return (
    <>
      <Head eyebrow="Stock control" title="Inventory" text="Adjust stock quantities and low-stock thresholds for every product." />
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Product, part number or brand'], ['filter', 'All stock', [['low', 'Low stock'], ['out', 'Out of stock'], ['available', 'Available']]]]} />
      <Load q={q}>{({ items }) => (
        <Table columns={['Product', 'Category', 'Current Stock', 'Threshold', 'Status', 'Update']} rows={items} empty="No products found.">
          {(p) => <StockRow key={`${p.id}-${p.stock_quantity}-${p.low_stock_threshold}`} p={p} act={act} />}
        </Table>
      )}</Load>
    </>
  );
}
