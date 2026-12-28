import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { qs, useFetch } from '../api';
import Hero3D from '../components/Hero3D';
import ProductCard from '../components/ProductCard';
import VehicleSelect, { emptyVehicle, isComplete } from '../components/VehicleSelect';
import { CountUp, Empty, Eyebrow, Load, Reveal, Stars, categoryIcon, tilt } from '../components/ui';
import StarField from '../components/Stars';
const WHY = [
  ['bi-car-front', 'Vehicle-first shopping', 'Select your exact vehicle before browsing parts to narrow down the right fit.'],
  ['bi-shield-check', 'Clear compatibility', 'Every fitment connection is stored separately so products can support multiple vehicles.'],
  ['bi-box-seam', 'Parts you can track', 'Stock information, orders and saved products are designed to stay connected.'],
  ['bi-person-check', 'Made for drivers', 'Save vehicles in My Garage and return to a faster, more personalized shopping flow.'],
];

const rise = (delay) => ({ initial: { opacity: 0, y: 40 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] } });

const Head = ({ eyebrow, title, to, link }) => (
  <Reveal className="section-head">
    <div><Eyebrow>{eyebrow}</Eyebrow><h2>{title}</h2></div>
    {to && <Link className="text-link" to={to}>{link} <i className="bi bi-arrow-up-right" /></Link>}
  </Reveal>
);

export default function Home() {
  const q = useFetch('/home');
  const [vehicle, setVehicle] = useState(emptyVehicle);
  const navigate = useNavigate();
  const find = (e) => { e.preventDefault(); if (isComplete(vehicle)) navigate(`/compatibility${qs(vehicle)}`); };

  return (
    <>
      <section className="hero">
          <div className="hero-glow" />
          <StarField />
          <div className="wrap hero-grid">
          <div>
            <motion.div {...rise(0)}><Eyebrow>Automotive parts. Matched properly.</Eyebrow></motion.div>
            <motion.h1 {...rise(0.1)}>Find the right part.<br /><span className="gradient-text">Fit it with confidence.</span></motion.h1>
            <motion.p {...rise(0.2)} className="muted lead">Shop trusted automotive parts and verify compatibility with your exact vehicle before adding anything to your cart.</motion.p>
            <motion.div {...rise(0.3)} className="actions">
              <Link className="btn primary large" to="/shop">Shop Parts <i className="bi bi-arrow-up-right" /></Link>
              <Link className="btn large" to="/compatibility">Check Compatibility</Link>
            </motion.div>
            <motion.div {...rise(0.4)} className="trust">
              <span><i className="bi bi-shield-check" /> Verified fitment</span>
              <span><i className="bi bi-truck" /> Fast delivery</span>
              <span><i className="bi bi-headset" /> Expert support</span>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9 }}><Hero3D /></motion.div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div>{[0, 1].map((n) => <span key={n}>NGK ✦ BREMBO ✦ BOSCH ✦ K&amp;N ✦ MOBIL ✦ EXIDE ✦ PHILIPS ✦ CTR ✦ GATES ✦ KYB ✦&nbsp;</span>)}</div>
      </div>

      <section className="wrap section">
        <Reveal className="panel glow">
          <Eyebrow>Start with your vehicle</Eyebrow>
          <h2>Shop parts that actually fit.</h2>
          <p className="muted">Choose your vehicle once and make compatibility the first filter.</p>
          <form className="vehicle-row" onSubmit={find}>
            <VehicleSelect value={vehicle} onChange={setVehicle} />
            <button className="btn primary" disabled={!isComplete(vehicle)}>Find My Parts <i className="bi bi-arrow-right" /></button>
          </form>
          <Link className="text-link" to="/garage"><i className="bi bi-plus-circle" /> Save vehicles to My Garage for quicker shopping.</Link>
        </Reveal>
      </section>

      <Load q={q}>{({ categories, featured, reviews, product_total: total }) => (
        <>
          <section className="wrap section">
            <Head eyebrow="Browse by system" title="Parts built around your car." to="/categories" link="View all categories" />
            <div className="grid six">
              {categories.map((c, i) => (
                <Reveal key={c.id} delay={i * 0.06}>
                  <Link className="card category" to={`/category/${c.slug}`} {...tilt}>
                    <i className={`bi ${categoryIcon(c.name)}`} />
                    <h3>{c.name}</h3>
                    <span className="muted">{c.product_count} parts <i className="bi bi-arrow-up-right" /></span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </section>

          <section className="wrap section">
            <Head eyebrow="Featured selection" title="Popular parts, ready to fit." to="/shop" link="Explore the shop" />
            <div className="grid four">{featured.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
          </section>

          <section className="band">
            <div className="wrap split">
              <Reveal>
                <Eyebrow>Why MotoSync</Eyebrow>
                <h2>Buy the part.<br /><span className="accent">Skip the guesswork.</span></h2>
                <p className="muted">Automotive parts are only useful when they fit. MotoSync puts vehicle compatibility at the center of the shopping experience.</p>
                <div className="stats">
                  <div><strong><CountUp value={total} /></strong><span>parts listed</span></div>
                  <div><strong><CountUp value={5} /></strong><span>fitment checks</span></div>
                </div>
                <Link className="btn" to="/compatibility">See how fitment works <i className="bi bi-arrow-right" /></Link>
              </Reveal>
              <div className="grid two">
                {WHY.map(([icon, title, text], i) => (
                  <Reveal key={title} delay={i * 0.1}>
                    <div className="card feature" {...tilt}><b>0{i + 1}</b><i className={`bi ${icon}`} /><h3>{title}</h3><p className="muted">{text}</p></div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          <section className="wrap section">
            <Head eyebrow="Customer feedback" title="Drivers saying it fits." />
            {reviews.length ? (
              <div className="grid three">
                {reviews.map((r, i) => (
                  <Reveal key={r.id} delay={i * 0.1}>
                    <article className="card pad">
                      <Stars value={r.rating} />
                      <p className="quote">“{r.review_text}”</p>
                      <div className="author"><span className="avatar">{r.reviewer_name.charAt(0).toUpperCase()}</span>
                        <div><strong>{r.reviewer_name}</strong><small>{r.product_name}</small></div></div>
                    </article>
                  </Reveal>
                ))}
              </div>
            ) : <Empty icon="bi-chat-quote" title="Approved customer reviews will appear here." />}
          </section>
        </>
      )}</Load>

      <section className="wrap section">
        <Reveal className="cta">
          <div><Eyebrow>Ready when you are</Eyebrow><h2>Know your car. Know your fit.</h2><p className="muted">Start with your vehicle and let MotoSync narrow the search.</p></div>
          <div className="actions"><Link className="btn primary" to="/compatibility">Check Compatibility</Link><Link className="btn" to="/shop">Browse Parts</Link></div>
        </Reveal>
      </section>
    </>
  );
}
