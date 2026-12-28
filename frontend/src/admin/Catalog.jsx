import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { qs, useFetch } from '../api';
import { Field, Load, money } from '../components/ui';
import useForm from '../components/useForm';
import { Filters, Head, Table, options, useAction } from './common';

const ACTIVE = options(['active', 'inactive']);
const Options = ({ list }) => list.map(([v, t]) => <option key={v} value={v}>{t}</option>);
const RowActions = ({ onEdit, onDelete, to }) => (
  <div className="actions nowrap">
    {to ? <Link className="btn small" to={to}>Edit</Link> : <button className="btn small" onClick={onEdit}>Edit</button>}
    <button className="btn small danger" onClick={onDelete}>Delete</button>
  </div>
);
const Pill = ({ value }) => <span className={`badge ${value === 'active' ? 'good' : 'bad'}`}>{value}</span>;

export function Products() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/products${qs(filters)}`);
  const categories = useFetch('/admin/categories');
  const act = useAction(q.reload);
  return (
    <>
      <Head eyebrow="Catalog management" title="Products" text="Create, edit, activate, deactivate and remove catalog products.">
        <Link className="btn primary" to="/admin/products/new"><i className="bi bi-plus-lg" /> Add Product</Link>
      </Head>
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Search name, part number or brand'], ['category', 'All categories', (categories.data?.items || []).map((c) => [c.id, c.name])], ['status', 'All status', ACTIVE]]} />
      <Load q={q}>{({ items }) => (
        <Table columns={['Product', 'Category', 'Price', 'Stock', 'Status', 'Actions']} rows={items} empty="No products found.">
          {(p) => (
            <tr key={p.id}>
              <td><strong>{p.name}</strong><small>{p.brand} · {p.part_number}</small></td>
              <td>{p.category_name}</td><td>{money(p.price, 2)}</td>
              <td><span className={`badge ${p.stock_quantity === 0 ? 'bad' : p.stock_quantity <= p.low_stock_threshold ? 'warn' : 'good'}`}>{p.stock_quantity}{p.stock_quantity <= p.low_stock_threshold ? ' · Low' : ''}</span></td>
              <td><Pill value={p.status} /></td>
              <td><RowActions to={`/admin/products/${p.id}`} onDelete={() => act(`/products/${p.id}`, 'DELETE', undefined, 'Delete this product?')} /></td>
            </tr>
          )}
        </Table>
      )}</Load>
    </>
  );
}

function ProductFields({ id, item, categories }) {
  const navigate = useNavigate();
  const act = useAction();
  const [form, bind] = useForm(item);
  const submit = async (e) => {
    e.preventDefault();
    if (await act(id ? `/products/${id}` : '/products', id ? 'PUT' : 'POST', form)) navigate('/admin/products');
  };
  return (
    <form className="panel form" onSubmit={submit}>
      <Field label="Product name *" required maxLength="180" {...bind('name')} />
      <Field label="Brand *" required maxLength="100" {...bind('brand')} />
      <Field label="Slug *" required maxLength="200" {...bind('slug')} />
      <Field label="Part number *" required maxLength="80" {...bind('part_number')} />
      <Field as="select" label="Category *" required {...bind('category_id')}><option value="">Select category</option><Options list={categories.map((c) => [c.id, c.name])} /></Field>
      <Field label="Price *" type="number" step="0.01" min="0.01" required {...bind('price')} />
      <Field label="Compare price" type="number" step="0.01" min="0" {...bind('compare_at_price')} />
      <Field label="Stock" type="number" min="0" {...bind('stock_quantity')} />
      <Field label="Low-stock threshold" type="number" min="0" {...bind('low_stock_threshold')} />
      <Field label="Image filename" placeholder="product.jpg" {...bind('image')} />
      <Field as="select" label="Status" {...bind('status')}><Options list={ACTIVE} /></Field>
      <Field wide as="textarea" label="Description" rows="5" {...bind('description')} />
      <button className="btn primary">{id ? 'Save Changes' : 'Create Product'}</button>
    </form>
  );
}

const BLANK_PRODUCT = { name: '', brand: '', slug: '', part_number: '', category_id: '', price: '', compare_at_price: '', stock_quantity: 0, low_stock_threshold: 5, image: '', status: 'active', description: '' };

export function ProductForm() {
  const { id } = useParams();
  const categories = useFetch('/admin/categories');
  const product = useFetch(id ? `/admin/products/${id}` : null);
  return (
    <>
      <Head eyebrow="Catalog" title={id ? 'Edit Product' : 'Add Product'}><Link className="btn" to="/admin/products">Back to Products</Link></Head>
      <Load q={categories}>{({ items }) => (id
        ? <Load q={product}>{({ item }) => <ProductFields key={id} id={id} item={item} categories={items} />}</Load>
        : <ProductFields item={BLANK_PRODUCT} categories={items.filter((c) => c.status === 'active')} />)}
      </Load>
    </>
  );
}

/** Add/edit form beside the list, used by categories, vehicles and mappings. */
function Editor({ resource, blank, editing, setEditing, reload, noun, createLabel, children }) {
  const act = useAction(reload);
  const [form, bind] = useForm(Object.fromEntries(Object.keys(blank).map((k) => [k, editing?.[k] ?? blank[k]])));
  const submit = async (e) => {
    e.preventDefault();
    if (await act(editing ? `/${resource}/${editing.id}` : `/${resource}`, editing ? 'PUT' : 'POST', form)) setEditing(null);
  };
  return (
    <form className="panel form one sticky" onSubmit={submit}>
      <h2>{editing ? `Edit ${noun}` : `Add ${noun}`}</h2>
      {children(bind)}
      <button className="btn primary">{editing ? 'Save Changes' : createLabel}</button>
      {editing && <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>}
    </form>
  );
}

/** Tracks the row being edited; `key` resets the form after each change. */
function useEditor() {
  const [state, set] = useState({ editing: null, round: 0 });
  const setEditing = (row) => {
    set((s) => ({ editing: row, round: s.round + 1 }));
    if (row) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return { editing: state.editing, setEditing, key: state.round };
}

export function Categories() {
  const q = useFetch('/admin/categories');
  const act = useAction(q.reload);
  const { editing, setEditing, key } = useEditor();
  return (
    <>
      <Head eyebrow="Catalog taxonomy" title="Categories" text="Manage product categories and visibility." />
      <div className="sidebar-layout">
        <Editor key={key} resource="categories" noun="Category" createLabel="Create Category" blank={{ name: '', slug: '', description: '', status: 'active' }} editing={editing} setEditing={setEditing} reload={q.reload}>
          {(bind) => <>
            <Field label="Name *" required {...bind('name')} />
            <Field label="Slug *" required {...bind('slug')} />
            <Field as="textarea" label="Description" rows="4" {...bind('description')} />
            <Field as="select" label="Status" {...bind('status')}><Options list={ACTIVE} /></Field>
          </>}
        </Editor>
        <Load q={q}>{({ items }) => (
          <Table columns={['Name', 'Products', 'Status', 'Actions']} rows={items} empty="No categories yet.">
            {(c) => (
              <tr key={c.id}><td><strong>{c.name}</strong><small>{c.slug}</small></td><td>{c.product_count}</td><td><Pill value={c.status} /></td>
                <td><RowActions onEdit={() => setEditing(c)} onDelete={() => act(`/categories/${c.id}`, 'DELETE', undefined, 'Delete this category?')} /></td></tr>
            )}
          </Table>
        )}</Load>
      </div>
    </>
  );
}

export function Vehicles() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/vehicles${qs(filters)}`);
  const act = useAction(q.reload);
  const { editing, setEditing, key } = useEditor();
  return (
    <>
      <Head eyebrow="Fitment catalog" title="Vehicles" text="Manage the exact vehicle definitions used by MotoSync compatibility.">
        <Link className="btn" to="/admin/add-vehicle"><i className="bi bi-plus-lg" /> Add Vehicle page</Link>
      </Head>
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Search make, model, engine or transmission']]} />
      <div className="sidebar-layout">
        <Editor key={key} resource="vehicles" noun="Vehicle" createLabel="Create Vehicle" blank={{ make: '', model: '', year_start: '', year_end: '', engine: '', transmission: '', fuel_type: '' }} editing={editing} setEditing={setEditing} reload={q.reload}>
          {(bind) => <>
            <Field label="Make *" required {...bind('make')} />
            <Field label="Model *" required {...bind('model')} />
            <Field label="Year start *" type="number" min="1900" max="2100" required {...bind('year_start')} />
            <Field label="Year end *" type="number" min="1900" max="2100" required {...bind('year_end')} />
            <Field label="Engine *" placeholder="1.6L 1ZR-FE" required {...bind('engine')} />
            <Field label="Transmission *" placeholder="Automatic" required {...bind('transmission')} />
            <Field label="Fuel type" placeholder="Petrol" {...bind('fuel_type')} />
          </>}
        </Editor>
        <Load q={q}>{({ items }) => (
          <Table columns={['Vehicle', 'Years', 'Engine', 'Fitments', 'Actions']} rows={items} empty="No vehicles found.">
            {(v) => (
              <tr key={v.id}><td><strong>{v.make} {v.model}</strong><small>{v.fuel_type}</small></td><td>{v.year_start}–{v.year_end}</td><td>{v.engine}<small>{v.transmission}</small></td><td>{v.fitment_count}</td>
                <td><RowActions onEdit={() => setEditing(v)} onDelete={() => act(`/vehicles/${v.id}`, 'DELETE', undefined, 'Delete this vehicle? Its fitments and garage entries are removed too.')} /></td></tr>
            )}
          </Table>
        )}</Load>
      </div>
    </>
  );
}

export function AddVehicle() {
  const navigate = useNavigate();
  const act = useAction();
  const [form, bind] = useForm({ make: '', model: '', year_start: '', year_end: '', engine: '', transmission: '', fuel_type: '' });
  const submit = async (e) => { e.preventDefault(); if (await act('/vehicles', 'POST', form)) navigate('/admin/vehicles'); };
  const list = (values) => <><option value="">Select</option><Options list={values.map((v) => [v, v])} /></>;
  return (
    <>
      <Head eyebrow="Fitment catalog" title="Add Vehicle" text="Add a vehicle specification for compatibility matching."><Link className="btn" to="/admin/vehicles">Back to Vehicles</Link></Head>
      <form className="panel form" onSubmit={submit}>
        <Field label="Make" placeholder="Toyota" required {...bind('make')} />
        <Field label="Model" placeholder="Corolla" required {...bind('model')} />
        <Field label="Starting Year" type="number" min="1900" max="2100" placeholder="2018" required {...bind('year_start')} />
        <Field label="Ending Year" type="number" min="1900" max="2100" placeholder="2024" required {...bind('year_end')} />
        <Field label="Engine" placeholder="1.8L Petrol" required {...bind('engine')} />
        <Field as="select" label="Transmission" required {...bind('transmission')}>{list(['Manual', 'Automatic', 'CVT', 'DCT'])}</Field>
        <Field as="select" label="Fuel Type" required {...bind('fuel_type')}>{list(['Petrol', 'Diesel', 'Hybrid', 'Electric'])}</Field>
        <div className="actions wide"><Link className="btn" to="/admin/vehicles">Cancel</Link><button className="btn primary">Add Vehicle</button></div>
      </form>
    </>
  );
}

export function Mappings() {
  const [filters, setFilters] = useState({});
  const q = useFetch(`/admin/compatibility${qs(filters)}`);
  const act = useAction(q.reload);
  const { editing, setEditing, key } = useEditor();
  return (
    <>
      <Head eyebrow="Vehicle fitment" title="Compatibility" text="Connect products to exact vehicle definitions." />
      <Filters value={filters} onApply={setFilters} fields={[['q', 'Search product or vehicle']]} />
      <Load q={{ ...q, stale: false }}>{({ items, products, vehicles }) => (
        <div className="sidebar-layout">
          <Editor key={key} resource="compatibility" noun="Mapping" createLabel="Add Mapping" blank={{ product_id: '', vehicle_id: '', notes: '' }} editing={editing} setEditing={setEditing} reload={q.reload}>
            {(bind) => <>
              <Field as="select" label="Product *" required {...bind('product_id')}><option value="">Select product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.part_number}</option>)}</Field>
              <Field as="select" label="Vehicle *" required {...bind('vehicle_id')}><option value="">Select vehicle</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.make} {v.model} {v.year_start}-{v.year_end} · {v.engine} · {v.transmission}</option>)}</Field>
              <Field label="Fitment note" maxLength="255" placeholder="Optional fitment note" {...bind('notes')} />
            </>}
          </Editor>
          <Table columns={['Product', 'Vehicle', 'Note', 'Actions']} rows={items} empty="No compatibility mappings found.">
            {(r) => (
              <tr key={r.id}><td><strong>{r.product_name}</strong><small>{r.part_number}</small></td><td><strong>{r.make} {r.model}</strong><small>{r.year_start}-{r.year_end} · {r.engine} · {r.transmission}</small></td><td>{r.notes || '—'}</td>
                <td><RowActions onEdit={() => setEditing(r)} onDelete={() => act(`/compatibility/${r.id}`, 'DELETE', undefined, 'Delete this mapping?')} /></td></tr>
            )}
          </Table>
        </div>
      )}</Load>
    </>
  );
}
