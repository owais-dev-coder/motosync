import { useState } from 'react';

/** [values, bind(name) props for inputs, setValues] */
export default function useForm(initial) {
  const [form, setForm] = useState(initial);
  const bind = (name) => ({ name, value: form[name] ?? '', onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })) });
  return [form, bind, setForm];
}
