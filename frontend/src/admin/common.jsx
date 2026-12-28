import { useState } from 'react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { Eyebrow } from '../components/ui';

export const Head = ({ eyebrow, title, text, children }) => (
  <div className="section-head"><div><Eyebrow>{eyebrow}</Eyebrow><h1>{title}</h1>{text && <p className="muted">{text}</p>}</div>{children}</div>
);

export const Table = ({ columns, rows, empty, children }) => (
  <div className="panel table-wrap"><table>
    <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map(children) : <tr><td colSpan={columns.length} className="center muted">{empty}</td></tr>}</tbody>
  </table></div>
);

/** Search/filter form that applies on submit. fields: [name, placeholder, options?] */
export function Filters({ fields, value, onApply }) {
  const blank = Object.fromEntries(fields.map(([n]) => [n, '']));
  const [draft, setDraft] = useState({ ...blank, ...value });
  return (
    <form className="filter-bar panel" onSubmit={(e) => { e.preventDefault(); onApply(draft); }}>
      {fields.map(([name, label, list]) => (list
        ? <select key={name} aria-label={label} value={draft[name]} onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}>
          <option value="">{label}</option>{list.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        : <input key={name} aria-label={label} placeholder={label} value={draft[name]} onChange={(e) => setDraft({ ...draft, [name]: e.target.value })} />))}
      <button className="btn primary">Filter</button>
      <button type="button" className="btn" onClick={() => { setDraft(blank); onApply(blank); }}>Reset</button>
    </form>
  );
}

/** Runs a write request, shows the result and calls done afterwards. */
export function useAction(done) {
  const { notify } = useApp();
  return async (path, method, body, question) => {
    if (question && !window.confirm(question)) return false;
    try {
      const d = await api(`/admin${path}`, { method, body });
      notify(d.message);
      done?.();
      return true;
    } catch (e) { notify(e.message, 'error'); done?.(); return false; }
  };
}

export const options = (list) => list.map((v) => [v, v[0].toUpperCase() + v.slice(1)]);
