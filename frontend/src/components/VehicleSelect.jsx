import { useEffect } from 'react';
import { qs, useFetch } from '../api';

export const FIELDS = ['make', 'model', 'year', 'engine', 'transmission'];
const PLURAL = { make: 'makes', model: 'models', year: 'years', engine: 'engines', transmission: 'transmissions' };
export const emptyVehicle = () => Object.fromEntries(FIELDS.map((f) => [f, '']));
export const isComplete = (v) => FIELDS.every((f) => v[f]);

function Level({ value, index, onChange }) {
  const name = FIELDS[index];
  const before = FIELDS.slice(0, index);
  const ready = before.every((f) => value[f]);
  const q = useFetch(ready ? `/compatibility/${PLURAL[name]}${qs(Object.fromEntries(before.map((f) => [f, value[f]])))}` : null);
  const items = ready && !q.stale ? q.data?.items || [] : [];
  const current = value[name];
  const known = items.map(String).includes(String(current));
  const invalid = Boolean(current && ready && !q.stale && !q.loading && q.data && !known);

  // Drop a prefilled value that is not a real option.
  useEffect(() => {
    if (invalid) onChange((v) => ({ ...v, ...Object.fromEntries(FIELDS.slice(index).map((f) => [f, ''])) }));
  }, [invalid, index, onChange]);

  const choose = (e) => {
    const next = e.target.value;
    onChange((v) => ({ ...v, [name]: next, ...Object.fromEntries(FIELDS.slice(index + 1).map((f) => [f, ''])) }));
  };
  const label = name[0].toUpperCase() + name.slice(1);
  return (
    <label className="field">
      <span>{label}</span>
      <select value={known ? current : ''} disabled={!items.length} onChange={choose}>
        <option value="">{q.loading && ready ? 'Loading…' : `Choose ${name}`}</option>
        {items.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      {q.error && <small>{q.error.message}</small>}
    </label>
  );
}

/** Cascading Make → Model → Year → Engine → Transmission selects. onChange is a state setter. */
export default function VehicleSelect({ value, onChange }) {
  return FIELDS.map((f, i) => <Level key={f} index={i} value={value} onChange={onChange} />);
}
