import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, useFetch } from '../api';
import { useApp } from '../context/AppContext';
import ProductCard, { Visual } from '../components/ProductCard';
import { Alert, Empty, Eyebrow, Field, Load, PAYMENT, PageHero, Status, date, money } from '../components/ui';

export function Wishlist() {
  const q = useFetch('/wishlist');
  const { counts } = useApp();
  // Reload when the heart button removes something.
  const previous = useRef(counts.wishlist_count);
  useEffect(() => {
    if (previous.current !== counts.wishlist_count) q.reload();
    previous.current = counts.wishlist_count;
  }, [counts.wishlist_count]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PageHero eyebrow="Saved parts" title="Your wishlist." text="Keep parts you are considering close to your vehicle and cart." />
      <Load q={q}>{({ items }) => (
        <section className="wrap section">
          {items.length
            ? <div className="grid four">{items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
            : <Empty icon="bi-heart" title="Your wishlist is empty" text="Save a part now and return to it when you are ready." to="/shop" action="Browse parts" />}
          {items.length > 0 && <p className="muted center">Tap the heart on a saved part to remove it.</p>}
        </section>
      )}</Load>
    </>
  );
}

const Row = ({ label, value, total }) => <div className={`sum-row${total ? ' total' : ''}`}><span>{label}</span><strong>{value}</strong></div>;
const Totals = ({ subtotal, shipping, discount, total }) => (
  <>
    <Row label="Subtotal" value={money(subtotal)} />
    <Row label="Shipping" value={Number(shipping) > 0 ? money(shipping) : 'Free'} />
    {discount !== undefined && <Row label="Discount" value={money(discount)} />}
    <Row label="Total" value={money(total)} total />
  </>
);

function CartItem({ item, busy, onQuantity, onRemove }) {
  const [draft, setDraft] = useState(item.quantity);
  useEffect(() => { setDraft(item.quantity); }, [item.quantity]);
  const out = item.stock_quantity < 1 || item.status !== 'active';
  const max = Math.max(1, item.stock_quantity);
  const commit = (value) => {
    const next = Math.max(1, Math.min(max, Math.floor(Number(value)) || 1));
    setDraft(next);
    if (next !== item.quantity) onQuantity(next);
  };
  return (
    <motion.article layout className="cart-item" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -80 }}>
      <Visual product={item} category="" />
      <div className="grow">
        <small>{item.brand} · Part #{item.part_number}</small>
        <h3><Link to={`/product/${item.slug}`}>{item.name}</Link></h3>
        {out ? <span className="badge bad">Out of stock</span>
          : item.stock_quantity <= item.low_stock_threshold ? <span className="badge warn">Only {item.stock_quantity} left</span>
            : <span className="badge good">In stock</span>}
        <p className="muted">Unit price: <strong>{money(item.price)}</strong></p>
      </div>
      <div className="cart-controls">
        <strong className="price">{money(item.price * item.quantity)}</strong>
        {!out && (
          <div className="qty" aria-label="Quantity controls">
            <button disabled={busy} aria-label="Decrease quantity" onClick={() => commit(item.quantity - 1)}>−</button>
            <input type="number" min="1" max={max} aria-label="Quantity" value={draft} disabled={busy}
              onChange={(e) => setDraft(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <button disabled={busy} aria-label="Increase quantity" onClick={() => commit(item.quantity + 1)}>+</button>
          </div>
        )}
        <button className="btn small danger" disabled={busy} onClick={onRemove}><i className="bi bi-trash" /> Remove</button>
      </div>
    </motion.article>
  );
}

export function Cart() {
  const q = useFetch('/cart');
  const { notify, refreshCounts } = useApp();
  const [busy, setBusy] = useState(false);
  const act = async (path, options) => {
    setBusy(true);
    try { notify((await api(path, options)).message); refreshCounts(); }
    catch (e) { notify(e.message, 'error'); }
    q.reload();
    setBusy(false);
  };
  return (
    <>
      <PageHero eyebrow="Your selection" title="Your cart." text="Review your automotive parts before checkout." />
      <Load q={q}>{({ items, subtotal, shipping, total }) => {
        const count = items.reduce((s, i) => s + i.quantity, 0);
        if (!items.length) {
          return <section className="wrap section"><Empty icon="bi-bag-x" title="Your cart is empty" text="Add a compatible part from the shop and it will appear here.">
            <div className="actions"><Link className="btn primary" to="/shop"><i className="bi bi-grid" /> Browse Parts</Link><Link className="btn" to="/compatibility"><i className="bi bi-car-front" /> Find Compatible Parts</Link></div>
          </Empty></section>;
        }
        return (
          <section className="wrap section summary-layout">
            <div className="panel">
              <div className="section-head"><div><Eyebrow>Cart items</Eyebrow><h2>{count} {count === 1 ? 'item' : 'items'}</h2></div>
                <button className="btn small" disabled={busy} onClick={() => window.confirm('Remove all items from your cart?') && act('/cart', { method: 'DELETE' })}><i className="bi bi-trash" /> Clear cart</button></div>
              <AnimatePresence>
                {items.map((item) => (
                  <CartItem key={item.product_id} item={item} busy={busy}
                    onQuantity={(quantity) => act(`/cart/${item.product_id}`, { method: 'PUT', body: { quantity } })}
                    onRemove={() => window.confirm(`Remove "${item.name}" from your cart?`) && act(`/cart/${item.product_id}`, { method: 'DELETE' })} />
                ))}
              </AnimatePresence>
            </div>
            <aside className="panel glow sticky">
              <Eyebrow>Order summary</Eyebrow><h2>Ready to checkout.</h2>
              <Row label="Items" value={count} />
              <Totals subtotal={subtotal} shipping={shipping} total={total} />
              <div className="meter"><motion.i animate={{ width: `${Math.min(100, (subtotal / 15000) * 100)}%` }} /></div>
              <p className="muted"><i className="bi bi-truck" /> {shipping ? `Add ${money(15000 - subtotal)} more for free delivery.` : 'Your order qualifies for free delivery.'}</p>
              <Link className="btn primary large" to="/checkout"><i className="bi bi-lock" /> Proceed to Checkout</Link>
              <Link className="btn" to="/shop">Continue shopping</Link>
            </aside>
          </section>
        );
      }}</Load>
    </>
  );
}

const PAY_OPTIONS = [['cod', 'bi-cash-stack', 'Pay when your order arrives.'], ['bank_transfer', 'bi-bank', 'Transfer payment using your order reference.'], ['card', 'bi-credit-card-2-front', 'Payment gateway integration can be connected later.']];

export function Checkout() {
  const q = useFetch('/cart');
  const { user, refreshCounts } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ shipping_name: user.name || '', shipping_phone: user.phone || '', shipping_address: user.address || '', shipping_city: user.city || '', notes: '', payment_method: 'cod' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const place = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('/orders', { method: 'POST', body: form });
      refreshCounts();
      navigate(`/order-success/${d.order_number}`, { replace: true });
    } catch (err) { setError(err.message); setBusy(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  return (
    <>
      <PageHero eyebrow="Secure checkout" title="Complete your order." text="Confirm your delivery details and choose your preferred payment method." />
      <Load q={q}>{({ items, subtotal, shipping, total }) => (!items.length ? <Navigate to="/cart" replace /> : (
        <form className="wrap section summary-layout" onSubmit={place} noValidate>
          <div>
            <Alert>{error}</Alert>
            <div className="panel">
              <Eyebrow>01 · Delivery</Eyebrow><h2>Where should we send it?</h2>
              <div className="form">
                <Field label="Full name" maxLength="100" required {...bind('shipping_name')} />
                <Field label="Phone number" type="tel" maxLength="25" required {...bind('shipping_phone')} />
                <Field label="Shipping address" maxLength="255" required {...bind('shipping_address')} />
                <Field label="City" maxLength="100" required {...bind('shipping_city')} />
                <Field wide as="textarea" label="Order notes (optional)" rows="3" maxLength="1000" placeholder="Delivery instructions or other notes..." {...bind('notes')} />
              </div>
            </div>
            <div className="panel">
              <Eyebrow>02 · Payment</Eyebrow><h2>Choose your payment method.</h2>
              {PAY_OPTIONS.map(([value, icon, text]) => (
                <motion.label whileHover={{ x: 6 }} key={value} className={`pay${form.payment_method === value ? ' selected' : ''}`}>
                  <input type="radio" name="payment_method" value={value} checked={form.payment_method === value} onChange={bind('payment_method').onChange} />
                  <i className={`bi ${icon}`} /><span><strong>{PAYMENT[value]}</strong><small>{text}</small></span>
                </motion.label>
              ))}
            </div>
          </div>
          <aside className="panel glow sticky">
            <Eyebrow>03 · Review</Eyebrow><h2>Order summary.</h2>
            {items.map((i) => <div className="sum-row" key={i.product_id}><span>{i.name}<small>{i.quantity} × {money(i.price)}</small></span><strong>{money(i.price * i.quantity)}</strong></div>)}
            <hr />
            <Totals subtotal={subtotal} shipping={shipping} total={total} />
            <button className="btn primary large block" disabled={busy}><i className="bi bi-shield-check" /> {busy ? 'Placing Order…' : `Place Order · ${money(total)}`}</button>
            <Link className="btn" to="/cart">Back to cart</Link>
            <p className="muted"><i className="bi bi-lock-fill" /> Your order is processed securely. Stock is checked and deducted inside a database transaction.</p>
          </aside>
        </form>
      ))}</Load>
    </>
  );
}

const missingOrder = <Empty icon="bi-receipt" title="That order could not be found." to="/orders" action="My orders" />;

const Delivery = ({ order }) => (
  <div className="panel"><Eyebrow>Delivery</Eyebrow><h3>{order.shipping_name}</h3><p className="muted">{order.shipping_phone}<br />{order.shipping_address}, {order.shipping_city}</p></div>
);

export function OrderSuccess() {
  const { number } = useParams();
  const q = useFetch(`/orders/${encodeURIComponent(number)}`);
  return (
    <Load q={q} notFound={missingOrder}>{({ order, items }) => (
      <section className="wrap narrow section center">
        <motion.div className="success-tick" initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 160 }}><i className="bi bi-check2" /></motion.div>
        <Eyebrow>Order confirmed</Eyebrow>
        <h1>Your order is on its way to processing.</h1>
        <p className="muted lead">Thanks for shopping with MotoSync. We saved your order and reserved the selected stock.</p>
        <div className="panel"><small>Order number</small><h2>{order.order_number}</h2></div>
        <div className="grid two">
          <Delivery order={order} />
          <div className="panel"><Eyebrow>Payment</Eyebrow><h3>{PAYMENT[order.payment_method]}</h3><p className="muted">Order status: <Status value={order.status} /><br />Total: <strong>{money(order.total_amount)}</strong></p></div>
        </div>
        <div className="panel left"><Eyebrow>Items</Eyebrow><h2>What you ordered</h2>
          {items.map((i) => <div className="sum-row" key={i.id}><span>{i.product_name}<small>Part #{i.part_number} · Qty {i.quantity}</small></span><strong>{money(i.line_total)}</strong></div>)}
          <Row label="Total paid / due" value={money(order.total_amount)} total />
        </div>
        <div className="actions center"><Link className="btn primary" to={`/orders/${order.order_number}`}>View Order Details</Link><Link className="btn" to="/shop">Continue Shopping</Link></div>
      </section>
    )}</Load>
  );
}

export function Orders() {
  const q = useFetch('/orders');
  return (
    <>
      <PageHero eyebrow="Account" title="My orders." text="Track previous purchases, payment status, delivery details and order items." />
      <Load q={q}>{({ items }) => (
        <section className="wrap section">
          {!items.length && <Empty title="No orders yet" text="Your confirmed MotoSync purchases will appear here." to="/shop" action="Browse Parts" />}
          {items.map((o, i) => (
            <motion.div key={o.id} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.06 }}>
              <Link className="card order-card" to={`/orders/${o.order_number}`}>
                <i className="bi bi-receipt big-icon" />
                <div className="grow"><Eyebrow>Order</Eyebrow><h3>{o.order_number}</h3><small>{date(o.placed_at, true)} · {o.item_count} {o.item_count === 1 ? 'item' : 'items'}</small></div>
                <div className="right"><Status value={o.status} /><strong className="price">{money(o.total_amount)}</strong><small>{PAYMENT[o.payment_method]}</small></div>
                <i className="bi bi-chevron-right" />
              </Link>
            </motion.div>
          ))}
        </section>
      )}</Load>
    </>
  );
}

const FLOW = ['confirmed', 'processing', 'shipped', 'delivered'];

export function OrderDetails() {
  const { number } = useParams();
  const q = useFetch(`/orders/${encodeURIComponent(number)}`);
  return (
    <Load q={q} notFound={missingOrder}>{({ order, items }) => (
      <>
        <PageHero eyebrow={`Order ${order.order_number}`} title="Order details." text={`Placed ${date(order.placed_at, true)}.`}>
          <Link className="text-link" to="/orders"><i className="bi bi-arrow-left" /> Back to orders</Link>
        </PageHero>
        <section className="wrap section summary-layout">
          <div>
            <div className="panel">
              <div className="section-head"><div><Eyebrow>Items</Eyebrow><h2>Order contents</h2></div><Status value={order.status} /></div>
              {items.map((i) => <div className="sum-row" key={i.id}><span>{i.product_name}<small>Part #{i.part_number} · {i.quantity} × {money(i.unit_price)}</small></span><strong>{money(i.line_total)}</strong></div>)}
              <hr />
              <Totals subtotal={order.subtotal} shipping={order.shipping_fee} discount={order.discount} total={order.total_amount} />
            </div>
            {order.status !== 'cancelled' && (
              <div className="panel"><Eyebrow>Status timeline</Eyebrow>
                <ol className="timeline">
                  {FLOW.map((step, i) => {
                    const done = i <= FLOW.indexOf(order.status);
                    return (
                      <motion.li key={step} className={done ? 'done' : ''} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}>
                        <span><i className={`bi ${done ? 'bi-check2' : 'bi-circle'}`} /></span>
                        <div><strong>{step[0].toUpperCase() + step.slice(1)}</strong><small>{done ? 'Completed' : 'Pending'}</small></div>
                      </motion.li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
          <aside>
            <Delivery order={order} />
            <div className="panel"><Eyebrow>Payment</Eyebrow><h3>{PAYMENT[order.payment_method]}</h3><p className="muted">Payment status: <Status value={order.payment_status} /></p></div>
            {order.notes && <div className="panel"><Eyebrow>Notes</Eyebrow><p className="muted pre">{order.notes}</p></div>}
            <Link className="btn" to="/shop">Continue Shopping</Link>
          </aside>
        </section>
      </>
    )}</Load>
  );
}
