import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { asset } from '../api';
import { useApp } from '../context/AppContext';
import { StockBadge, categoryIcon, money, tilt, visualClass } from './ui';

export function Visual({ product, category = product.category_name, children }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={visualClass(category)}>
      {category && <span className="tag">{category}</span>}
      <i className={`bi ${categoryIcon(category)}`} />
      {product.image_url && !broken && <img src={asset(product.image_url)} alt={product.name} loading="lazy" onError={() => setBroken(true)} />}
      <span className="brand-tag">{product.brand}</span>
      {children}
    </div>
  );
}

export function CompareButton({ id, label }) {
  const { compare, toggleCompare } = useApp();
  const on = compare.includes(id);
  return (
    <button type="button" className={`btn icon${on ? ' on' : ''}`} aria-pressed={on} aria-label="Compare product" title="Compare" onClick={() => toggleCompare(id)}>
      <i className={`bi ${on ? 'bi-check2' : 'bi-bar-chart'}`} /> {label}
    </button>
  );
}

export default function ProductCard({ product, index = 0, note }) {
  const { addToCart, toggleWishlist } = useApp();
  const text = product.description || '';
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (index % 4) * 0.08 }}>
      <article className="card product" {...tilt}>
        <Link to={`/product/${product.slug}`} aria-label={product.name}><Visual product={product} /></Link>
        <div className="card-body">
          <small className="muted">Part No. {product.part_number}</small>
          <h3><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
          {text && <p className="muted">{text.length > 105 ? `${text.slice(0, 105)}…` : text}</p>}
          {(note || product.fitment_notes) && <p className="fit-note"><i className="bi bi-shield-check" /> {note || product.fitment_notes}</p>}
          <div className="price-row">
            <div>
              <strong className="price">{money(product.price)}</strong>
              {Number(product.compare_at_price) > Number(product.price) && <del>{money(product.compare_at_price)}</del>}
            </div>
            <StockBadge product={product} />
          </div>
          <div className="actions">
            <button type="button" className="btn primary grow" disabled={product.stock_quantity < 1} onClick={() => addToCart(product.id)}>
              <i className="bi bi-bag-plus" /> Add to cart
            </button>
            <button type="button" className="btn icon" aria-label="Save to wishlist" title="Wishlist" onClick={() => toggleWishlist(product.id)}><i className="bi bi-heart" /></button>
            <CompareButton id={product.id} />
          </div>
        </div>
      </article>
    </motion.div>
  );
}
