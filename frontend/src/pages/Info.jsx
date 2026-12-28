import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Alert, Empty, Eyebrow, Field, PageHero, Reveal, tilt } from '../components/ui';
import useForm from '../components/useForm';

const Cards = ({ items }) => (
  <section className="wrap section grid three">
    {items.map(([icon, title, text, tag], i) => (
      <Reveal key={title} delay={(i % 3) * 0.1}>
        <article className="card pad feature" {...tilt}><i className={`bi ${icon}`} />{tag && <Eyebrow>{tag}</Eyebrow>}<h3>{title}</h3><p className="muted">{text}</p></article>
      </Reveal>
    ))}
  </section>
);

export function About() {
  return (
    <>
      <PageHero eyebrow="About MotoSync" title="A smarter way to find" accent="automotive parts." text="MotoSync is a university Web Technologies project created by Code Weavers. The platform combines a modern parts store with a vehicle compatibility system so customers can check fitment before they buy.">
        <p className="muted">The project focuses on practical e-commerce workflows, normalized database design, secure development, responsive UI and reusable REST APIs.</p>
      </PageHero>
      <section className="wrap section grid four">
        {[['Platform', 'React + Express + PostgreSQL'], ['Team', 'Code Weavers'], ['Focus', 'Fitment'], ['Tagline', 'Right Part. Right Fit.']].map(([k, v], i) => (
          <Reveal key={k} delay={i * 0.08} className="panel"><small>{k}</small><h3>{v}</h3></Reveal>
        ))}
      </section>
      <Cards items={[['bi-car-front', 'Vehicle-first', 'Choose the exact vehicle definition before relying on product fitment.'], ['bi-database-check', 'Data-backed', 'Products, vehicles, compatibility, orders and reviews are managed through PostgreSQL.'], ['bi-phone', 'Responsive', 'The same automotive UI system is designed for desktop, tablet and mobile screens.']]} />
    </>
  );
}

export function Contact() {
  const [form, bind, setForm] = useForm({ name: '', email: '', message: '' });
  const [status, setStatus] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const d = await api('/contact', { method: 'POST', body: form });
      setStatus({ type: 'success', text: d.message });
      setForm({ name: '', email: '', message: '' });
    } catch (err) { setStatus({ type: 'error', text: err.message }); }
  };
  return (
    <>
      <PageHero eyebrow="Contact MotoSync" title="Need help finding" accent="the right part?" text="Send the MotoSync team a message. For a fitment question, include your vehicle details and part number where available." />
      <section className="wrap section sidebar-layout">
        <Reveal className="panel">
          <p><i className="bi bi-envelope accent" /> <strong>Email</strong><br /><span className="muted">support@motosync.local</span></p>
          <p><i className="bi bi-shield-check accent" /> <strong>Fitment support</strong><br /><span className="muted">Share make, model, year, engine and transmission.</span></p>
        </Reveal>
        <Reveal className="panel glow">
          {status && <Alert type={status.type}>{status.text}</Alert>}
          <form className="form" onSubmit={submit} noValidate>
            <Field label="Name" {...bind('name')} />
            <Field label="Email" type="email" {...bind('email')} />
            <Field wide as="textarea" label="Message" rows="6" {...bind('message')} />
            <button className="btn primary">Send Message <i className="bi bi-arrow-up-right" /></button>
          </form>
        </Reveal>
      </section>
    </>
  );
}

const POSTS = [
  ['bi-shield-check', 'Why exact vehicle fitment matters', 'Part numbers can look similar while fitting very different applications. Use your exact make, model, year, engine and transmission before buying.', 'Fitment'],
  ['bi-disc', 'Know the signs of worn brake components', 'Noise, vibration and reduced stopping performance can indicate maintenance is due. Always inspect the full braking system before replacing individual parts.', 'Maintenance'],
  ['bi-bar-chart', 'How to compare automotive parts', 'Compare the part number, brand, application, stock status, price and fitment notes rather than relying on appearance alone.', 'Buying Guide'],
  ['bi-car-front', 'Use My Garage for faster shopping', 'Save your vehicles once and reuse them across MotoSync to check compatible products without repeating the vehicle selection every time.', 'Garage'],
  ['bi-funnel', 'Filters: small parts with a big job', 'Air, oil and cabin filters serve different systems. Confirm the correct application and replacement interval for your vehicle before ordering.', 'Maintenance'],
  ['bi-check2-circle', 'What to check before placing an order', 'Review fitment, part number, quantity, stock and shipping information before checkout so the order matches your vehicle and needs.', 'Shopping'],
];

export function Blog() {
  return (
    <>
      <PageHero eyebrow="MotoSync Guides" title="Automotive knowledge that helps you" accent="buy with confidence." text="Practical fitment, maintenance and shopping guidance built around the same principle as MotoSync: the right part for the right vehicle.">
        <Link className="btn primary" to="/compatibility">Check My Vehicle <i className="bi bi-arrow-up-right" /></Link>
      </PageHero>
      <Cards items={POSTS} />
      <section className="wrap section"><Reveal className="cta">
        <div><Eyebrow>Need the right fit?</Eyebrow><h2>Choose your vehicle before you shop.</h2><p className="muted">MotoSync can filter parts using your exact vehicle definition.</p></div>
        <Link className="btn primary large" to="/compatibility">Check Compatibility</Link>
      </Reveal></section>
    </>
  );
}

export const NotFound = () => <section className="wrap section"><Empty icon="bi-signpost-split" title="Page not found" to="/" action="Back home" /></section>;
