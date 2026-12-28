import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, qs, useFetch } from '../api';
import { useApp } from '../context/AppContext';
import ProductCard, { Visual } from '../components/ProductCard';
import VehicleSelect, { FIELDS, isComplete } from '../components/VehicleSelect';
import { Alert, Empty, Eyebrow, Load, PageHero, Spinner, Stars, StockBadge, money } from '../components/ui';

export function Compatibility() {
  const [params, setParams] = useSearchParams();
  const fromUrl = useCallback(() => Object.fromEntries(FIELDS.map((f) => [f, params.get(f) || ''])), [params]);
  const [vehicle, setVehicle] = useState(fromUrl);
  const { user } = useApp();
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const searched = fromUrl();
  const q = useFetch(isComplete(searched) ? `/compatibility/products${qs(searched)}` : null);
  const complete = isComplete(vehicle);

  useEffect(() => { setStatus(null); }, [vehicle]);

  const save = async () => {
    setSaving(true);
    try {
      const d = await api('/garage', { method: 'POST', body: { ...vehicle, set_default: '0' } });
      setStatus({ type: 'success', text: d.message });
    } catch (e) { setStatus({ type: 'error', text: e.message }); }
    setSaving(false);
  };

  return (
    <>
      <PageHero eyebrow="MotoSync Fitment" title="Find parts that" accent="fit." text="Choose your exact vehicle configuration. MotoSync checks the fitment database before showing compatible parts." />
      <section className="wrap section sidebar-layout">
        <form className="panel glow sticky form one" onSubmit={(e) => { e.preventDefault(); setParams(vehicle); }}>
          <div><Eyebrow>Step 1</Eyebrow><h2>Your vehicle</h2></div>
          <VehicleSelect value={vehicle} onChange={setVehicle} />
          <button className="btn primary" disabled={!complete}>Find Compatible Parts <i className="bi bi-search" /></button>
          {user
            ? <button type="button" className="btn" disabled={!complete || saving} onClick={save}><i className="bi bi-bookmark-plus" /> {saving ? 'Saving…' : 'Save to Garage'}</button>
            : <Link className="btn" to="/login" state={{ from: `/compatibility${qs(vehicle)}` }}><i className="bi bi-person" /> Sign In to Save</Link>}
          <Link className="text-link" to="/garage"><i className="bi bi-car-front" /> My Garage</Link>
          {status && <Alert type={status.type}>{status.text}</Alert>}
        </form>
        <div>
          {!isComplete(searched) && <Empty icon="bi-car-front" title="Select your vehicle" text="Choose make, model, year, engine and transmission to see compatible parts." />}
          {q.loading && <Spinner />}
          <Alert>{q.error?.message}</Alert>
          {q.data && !q.loading && (q.data.items.length ? (
            <>
              <h2>{q.data.items.length} compatible part{q.data.items.length === 1 ? '' : 's'}</h2>
              <p className="muted">{searched.make} {searched.model} · {searched.year} · {searched.engine} · {searched.transmission}</p>
              <div className="grid two">{q.data.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
            </>
          ) : <Empty icon="bi-search" title="No compatible parts found" text="No parts are listed for this exact configuration yet." to="/shop" action="Browse all parts" />)}
        </div>
      </section>
    </>
  );
}

export function Garage() {
  const q = useFetch('/garage');
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  const act = async (path, method) => {
    setBusy(true);
    try { notify((await api(path, { method })).message); q.reload(); }
    catch (e) { notify(e.message, 'error'); }
    setBusy(false);
  };
  const link = (v, year) => `/compatibility${qs({ make: v.make, model: v.model, year, engine: v.engine, transmission: v.transmission })}`;

  return (
    <>
      <PageHero eyebrow="My Garage" title="Your vehicles." accent="Your fitment shortcut." text="Save the vehicles you own, set one as your default, and jump straight to compatible parts whenever you shop." />
      <Load q={q}>{({ items }) => (
        <section className="wrap section">
          <div className="section-head"><div><Eyebrow>Saved vehicles</Eyebrow><h2>Your Garage</h2></div><Link className="btn primary" to="/compatibility"><i className="bi bi-plus-lg" /> Add Vehicle</Link></div>
          {!items.length && <Empty icon="bi-car-front" title="Your garage is empty" text="Save your first vehicle so MotoSync can help you find the right parts faster." to="/compatibility" action="Select a Vehicle" />}
          <div className="grid three">
            <AnimatePresence>
              {items.map((v) => (
                <motion.article layout key={v.garage_id} className={`card pad${v.is_default ? ' selected' : ''}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }}>
                  <div className="price-row"><i className="bi bi-car-front big-icon" />{v.is_default === 1 && <span className="badge good"><i className="bi bi-star-fill" /> Default</span>}</div>
                  <Eyebrow>{v.nickname || 'Saved vehicle'}</Eyebrow>
                  <h3>{v.make} {v.model}</h3>
                  <dl className="specs">
                    <dt>Years</dt><dd>{v.year_start === v.year_end ? v.year_start : `${v.year_start}–${v.year_end}`}</dd>
                    <dt>Fuel</dt><dd>{v.fuel_type || '—'}</dd>
                    <dt>Engine</dt><dd>{v.engine}</dd>
                    <dt>Transmission</dt><dd>{v.transmission}</dd>
                  </dl>
                  <Link className="btn primary block" to={link(v, v.year_start)}>Find Compatible Parts <i className="bi bi-arrow-right" /></Link>
                  <div className="actions">
                    {v.is_default !== 1 && <button className="btn small" disabled={busy} onClick={() => act(`/garage/${v.garage_id}/default`, 'PUT')}><i className="bi bi-star" /> Set as default</button>}
                    <Link className="btn small" to={link(v, Math.min(new Date().getFullYear(), v.year_end))}><i className="bi bi-shield-check" /> Check compatibility</Link>
                    <button className="btn small danger" disabled={busy} onClick={() => window.confirm('Remove this vehicle from your garage?') && act(`/garage/${v.garage_id}`, 'DELETE')}><i className="bi bi-trash" /> Remove vehicle</button>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
          <div className="panel tip"><i className="bi bi-lightbulb" /><div><Eyebrow>Garage tip</Eyebrow><h3>Set your daily driver as the default.</h3><p className="muted">You can use it as your starting vehicle whenever we add faster fitment shortcuts to the shopping flow.</p></div></div>
        </section>
      )}</Load>
    </>
  );
}

export function Compare() {
  const { compare, setCompare, toggleCompare, addToCart } = useApp();
  const q = useFetch(compare.length ? `/compare?ids=${compare.join(',')}` : null);
  // Drop ids of products that no longer exist.
  useEffect(() => {
    if (q.data && !q.stale && !q.loading && q.data.products.length !== compare.length) setCompare(q.data.products.map((p) => p.id));
  }, [q.data, q.stale, q.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const products = (q.data?.products || []).filter((p) => compare.includes(p.id));
  const row = (label, render) => <tr><th scope="row">{label}</th>{products.map((p) => <td key={p.id}>{render(p)}</td>)}</tr>;

  return (
    <>
      <PageHero eyebrow="Compare" title="Side-by-side." accent="Choose with confidence." text="Compare up to four MotoSync parts across fitment, brand, pricing, stock and customer ratings." />
      <section className="wrap section">
        <Alert>{q.error?.message}</Alert>
        {!compare.length && <Empty icon="bi-bar-chart" title="Your comparison is empty" text="Add two or more parts from the shop, category or product pages." to="/shop" action="Browse parts" />}
        {q.loading && !products.length && <Spinner />}
        {products.length > 0 && (
          <>
            <div className="section-head"><div><Eyebrow>Comparison tray</Eyebrow><h2>{products.length} product{products.length === 1 ? '' : 's'}</h2></div>
              <div className="actions"><Link className="btn" to="/shop">Add more</Link><button className="btn" onClick={() => setCompare([])}><i className="bi bi-trash" /> Clear</button></div></div>
            <div className="table-wrap panel"><table className="compare">
              <thead><tr><th>Specification</th>{products.map((p) => (
                <th key={p.id}>
                  <button className="btn small icon" aria-label={`Remove ${p.name}`} onClick={() => toggleCompare(p.id)}><i className="bi bi-x-lg" /></button>
                  <Visual product={p} />
                  <h3><Link to={`/product/${p.slug}`}>{p.name}</Link></h3><small>Part {p.part_number}</small>
                </th>))}</tr></thead>
              <tbody>
                {row('Price', (p) => <><strong>{money(p.price)}</strong> {p.compare_at_price > p.price && <del>{money(p.compare_at_price)}</del>}</>)}
                {row('Brand', (p) => p.brand)}
                {row('Category', (p) => p.category_name)}
                {row('Stock', (p) => <StockBadge product={p} />)}
                {row('Customer rating', (p) => <><Stars value={p.rating} /><small>{Number(p.rating).toFixed(1)}/5 · {p.review_count} reviews</small></>)}
                {row('Description', (p) => p.description || 'No description available.')}
                {row('Action', (p) => <div className="actions"><button className="btn primary" disabled={p.stock_quantity < 1} onClick={() => addToCart(p.id)}><i className="bi bi-bag-plus" /> Add to cart</button><Link className="btn" to={`/product/${p.slug}`}>View part</Link></div>)}
              </tbody>
            </table></div>
          </>
        )}
      </section>
    </>
  );
}
