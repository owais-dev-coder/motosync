import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, qs, useFetch } from '../api';
import { useApp } from '../context/AppContext';
import ProductCard, { CompareButton, Visual } from '../components/ProductCard';
import VehicleSelect, { emptyVehicle, isComplete } from '../components/VehicleSelect';
import { Alert, Empty, Eyebrow, Field, Load, PageHero, Reveal, Spinner, Stars, StockBadge, categoryIcon, date, money, tilt } from '../components/ui';

export function Shop() {
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) || '';
  const [search, setSearch] = useState(get('q'));
  const filters = useFetch('/shop/filters');
  const q = useFetch(`/shop?${params}`);

  const update = (changes, keepPage = false) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (!keepPage) next.delete('page');
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return next;
  }, { replace: true });

  useEffect(() => { setSearch(params.get('q') || ''); }, [params]);
  useEffect(() => {
    if (search === get('q')) return undefined;
    const timer = setTimeout(() => update({ q: search }), 350);
    return () => clearTimeout(timer);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (name, first, options) => (
    <select aria-label={name} value={get(name)} onChange={(e) => update({ [name]: e.target.value })}>
      {first && <option value="">{first}</option>}
      {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );

  return (
    <>
      <PageHero eyebrow="MotoSync catalog" title="Parts that fit." accent="Your drive deserves it." text="Search verified parts by name, brand, category, price and stock. Use Vehicle Compatibility for exact fitment." />
      <section className="wrap section">
        <form className="filter-bar panel" onSubmit={(e) => { e.preventDefault(); update({ q: search }); }}>
          <input type="search" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search parts, brands or part numbers" />
          {select('category', 'All categories', (filters.data?.categories || []).map((c) => [c.id, c.name]))}
          {select('brand', 'All brands', (filters.data?.brands || []).map((b) => [b, b]))}
          {select('sort', null, [['', 'Newest'], ['price_low', 'Price: Low to High'], ['price_high', 'Price: High to Low'], ['name', 'Name A–Z']])}
          {select('stock', 'Any stock', [['in_stock', 'In stock'], ['low_stock', 'Low stock'], ['out_of_stock', 'Out of stock']])}
          <button className="btn primary"><i className="bi bi-sliders2" /> Apply filters</button>
          <button type="button" className="btn" onClick={() => { setSearch(''); setParams({}); }}>Reset</button>
        </form>
        <Alert>{q.error?.message}</Alert>
        {!q.data ? q.loading && <Spinner /> : (
          <div style={{ opacity: q.loading ? 0.5 : 1, transition: 'opacity .2s' }}>
            <p className="muted right">{q.data.meta.total.toLocaleString()} products found</p>
            {q.data.items.length
              ? <div className="grid three">{q.data.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
              : <Empty title="No products match your filters" text="Try a broader search or clear some filters." to="/shop" action="View all products" />}
            {q.data.meta.total_pages > 1 && (
              <nav className="pagination" aria-label="Shop pagination">
                {Array.from({ length: q.data.meta.total_pages }, (_, i) => i + 1).map((n) => (
                  <button key={n} className={`btn${n === q.data.meta.page ? ' primary' : ''}`} onClick={() => { update({ page: String(n) }, true); window.scrollTo({ top: 200, behavior: 'smooth' }); }}>{n}</button>
                ))}
              </nav>
            )}
          </div>
        )}
      </section>
    </>
  );
}

export function Categories() {
  const q = useFetch('/categories');
  return (
    <>
      <PageHero eyebrow="Browse by system" title="Find the right" accent="automotive category." text="Explore MotoSync parts by the system they serve, then drill into individual products." />
      <Load q={q}>{({ items }) => (
        <section className="wrap section grid three">
          {items.map((c, i) => (
            <Reveal key={c.id} delay={(i % 3) * 0.08}>
              <Link className="card category large" to={`/category/${c.slug}`} {...tilt}>
                <i className={`bi ${categoryIcon(c.name)}`} />
                <h2>{c.name}</h2>
                <p className="muted">{c.description}</p>
                <span>{c.product_count} products <i className="bi bi-arrow-right" /></span>
              </Link>
            </Reveal>
          ))}
        </section>
      )}</Load>
    </>
  );
}

export function Category() {
  const { slug } = useParams();
  const q = useFetch(`/categories/${encodeURIComponent(slug)}`);
  return (
    <Load q={q} notFound={<Empty icon="bi-folder-x" title="Category not found" to="/categories" action="Back to categories" />}>
      {({ category, products }) => (
        <>
          <PageHero eyebrow="Category" title={category.name} text={category.description}>
            <Link className="btn primary" to={`/shop?category=${category.id}`}>Open in full shop <i className="bi bi-arrow-right" /></Link>
          </PageHero>
          <section className="wrap section">
            <div className="section-head"><h2>Available parts</h2><span className="muted">{products.length} products</span></div>
            {products.length
              ? <div className="grid three">{products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
              : <Empty title="No active products in this category" />}
          </section>
        </>
      )}
    </Load>
  );
}

function FitmentChecker({ productId }) {
  const [vehicle, setVehicle] = useState(emptyVehicle);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setResult(null); }, [vehicle]);
  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { setResult(await api(`/compatibility/check${qs({ product_id: productId, ...vehicle })}`)); }
    catch (err) { setResult({ error: err.message }); }
    setBusy(false);
  };
  return (
    <Reveal className="panel glow">
      <Eyebrow>Fitment checker</Eyebrow>
      <h2>Will it fit your vehicle?</h2>
      <p className="muted">Select your exact vehicle configuration and MotoSync will check this part against its fitment records.</p>
      <form className="vehicle-row" onSubmit={check}>
        <VehicleSelect value={vehicle} onChange={setVehicle} />
        <button className="btn primary" disabled={!isComplete(vehicle) || busy}>{busy ? 'Checking…' : 'Check Compatibility'} <i className="bi bi-shield-check" /></button>
      </form>
      {result && (result.error ? <Alert>{result.error}</Alert> : (
        <Alert type={result.compatible ? 'success' : 'warning'}>
          <strong>{result.compatible ? 'Compatible' : 'Not listed as compatible'}</strong><br />{result.message}
        </Alert>
      ))}
    </Reveal>
  );
}

function ReviewForm({ productId, data }) {
  const { user, notify } = useApp();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const box = (icon, title, body, action) => (
    <div className="empty small"><i className={`bi ${icon}`} /><strong>{title}</strong><span className="muted">{body}</span>{action}</div>
  );
  if (sent) return box('bi-hourglass-split', 'Review submitted for approval.', 'Thanks for sharing your experience with MotoSync.');
  if (!user) return box('bi-person-lock', 'Sign in to review', 'You need an account and a completed purchase before submitting a product review.', <Link className="btn primary" to="/login">Sign in</Link>);
  if (data.hasReviewed) return box('bi-check-circle', 'Review already submitted', 'Your review is already recorded for this product.');
  if (!data.hasPurchased) return box('bi-shield-lock', 'Purchase required', 'Buy this product first, then return here to share verified feedback.', <Link className="btn" to="/orders">My orders</Link>);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await api('/reviews', { method: 'POST', body: { product_id: productId, rating, review_text: text } });
      notify(d.message);
      setSent(true);
    } catch (err) { notify(err.message, 'error'); setBusy(false); }
  };
  return (
    <form className="form one" onSubmit={submit}>
      <div className="field"><span>Your rating</span>
        <div className="star-input">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} aria-label={`${n} out of 5`} aria-pressed={rating === n} onClick={() => setRating(n)}>
              <i className={`bi ${n <= rating ? 'bi-star-fill' : 'bi-star'}`} />
            </button>
          ))}
        </div>
      </div>
      <Field as="textarea" label="Review (optional)" rows="4" maxLength="1200" value={text} onChange={(e) => setText(e.target.value)} placeholder="How did this part perform on your vehicle?" />
      <button className="btn primary" disabled={busy}>Submit review <i className="bi bi-send" /></button>
    </form>
  );
}

export function Product() {
  const { slug } = useParams();
  const { user, addToCart, toggleWishlist } = useApp();
  const q = useFetch(`/shop/product/${encodeURIComponent(slug)}`);
  return (
    <Load key={user?.id || 'guest'} q={q} notFound={<Empty icon="bi-search" title="Product not found" to="/shop" action="Back to shop" />}>
      {(data) => {
        const { product: p, vehicles, reviews, related } = data;
        const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
        return (
          <div className="wrap" key={p.id}>
            <nav className="crumbs muted"><Link to="/shop">Shop</Link> / <Link to={`/category/${p.category_slug}`}>{p.category_name}</Link> / {p.name}</nav>
            <section className="section split top">
              <div className="detail-visual" {...tilt}><Visual product={p} /></div>
              <Reveal>
                <Eyebrow>{p.brand}</Eyebrow>
                <h1>{p.name}</h1>
                <p><Stars value={average} /> <span className="muted">{reviews.length} approved reviews</span></p>
                <p><strong className="price large">{money(p.price)}</strong> {p.compare_at_price > p.price && <del>{money(p.compare_at_price)}</del>}</p>
                <p className="muted lead">{p.description}</p>
                <dl className="specs">
                  <dt>Part number</dt><dd>{p.part_number}</dd>
                  <dt>Brand</dt><dd>{p.brand}</dd>
                  <dt>Category</dt><dd>{p.category_name}</dd>
                  <dt>Stock</dt><dd><StockBadge product={p} /></dd>
                </dl>
                <div className="actions">
                  <button className="btn primary large" disabled={p.stock_quantity < 1} onClick={() => addToCart(p.id)}><i className="bi bi-bag-plus" /> Add to cart</button>
                  <button className="btn large icon" aria-label="Save to wishlist" onClick={() => toggleWishlist(p.id)}><i className="bi bi-heart" /></button>
                  <CompareButton id={p.id} label="Compare" />
                  <Link className="btn large" to="/compatibility">Check compatibility</Link>
                </div>
              </Reveal>
            </section>

            <section className="section"><FitmentChecker productId={p.id} /></section>

            <Reveal className="section">
              <div className="section-head"><div><Eyebrow>Fitment</Eyebrow><h2>Compatible vehicles</h2></div><span className="muted">{vehicles.length} fitments</span></div>
              {vehicles.length ? (
                <div className="table-wrap panel"><table>
                  <thead><tr><th>Vehicle</th><th>Years</th><th>Engine</th><th>Transmission</th></tr></thead>
                  <tbody>{vehicles.map((v) => (
                    <tr key={v.id}><td><strong>{v.make} {v.model}</strong><small>{v.notes}</small></td><td>{v.year_start}–{v.year_end}</td><td>{v.engine}</td><td>{v.transmission}</td></tr>
                  ))}</tbody>
                </table></div>
              ) : <p className="muted">No vehicle fitment records are currently listed for this product.</p>}
            </Reveal>

            <section className="section split top">
              <Reveal>
                <Eyebrow>Reviews</Eyebrow><h2>What customers say</h2>
                <p><strong className="price">{average.toFixed(1)}</strong> <Stars value={average} /> <span className="muted">{reviews.length} approved reviews</span></p>
                {!reviews.length && <p className="muted">No approved reviews yet.</p>}
                {reviews.slice(0, 4).map((r) => (
                  <article className="card pad" key={r.id}>
                    <strong>{r.reviewer}</strong> <Stars value={r.rating} />
                    {r.review_text && <p className="pre">{r.review_text}</p>}
                    <small>{date(r.created_at)}</small>
                  </article>
                ))}
              </Reveal>
              <Reveal className="panel">
                <Eyebrow>Verified buyers</Eyebrow><h2>Share your experience</h2>
                <p className="muted">Reviews are moderated before appearing publicly. Only customers who purchased this product can submit one review.</p>
                <ReviewForm productId={p.id} data={data} />
              </Reveal>
            </section>

            {related.length > 0 && (
              <section className="section">
                <Eyebrow>More from this system</Eyebrow><h2>Related parts</h2>
                <div className="grid three">{related.map((item, i) => <ProductCard key={item.id} product={item} index={i} />)}</div>
              </section>
            )}
          </div>
        );
      }}
    </Load>
  );
}
