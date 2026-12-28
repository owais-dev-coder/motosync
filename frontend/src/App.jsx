import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from './context/AppContext';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Home from './pages/Home';
import { Categories, Category, Product, Shop } from './pages/Catalog';
import { Compare, Compatibility, Garage } from './pages/Fitment';
import { Cart, Checkout, OrderDetails, OrderSuccess, Orders, Wishlist } from './pages/Shopping';
import { Login, Profile, Register } from './pages/Account';
import { About, Blog, Contact, NotFound } from './pages/Info';
import AdminLayout, { AdminLogin } from './admin/AdminLayout';
import { AddVehicle, Categories as AdminCategories, Mappings, ProductForm, Products, Vehicles } from './admin/Catalog';
import { Dashboard, Inventory, OrderView, Orders as AdminOrders, Reviews, Users } from './admin/Manage';

function Private({ children }) {
  const { user } = useApp();
  const location = useLocation();
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

export default function App() {
  const { ready } = useApp();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  if (!ready) return <Spinner />;

  if (pathname === '/admin/login') return <AdminLogin />;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <AdminLayout>
        <Routes>
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/products" element={<Products />} />
          <Route path="/admin/products/new" element={<ProductForm />} />
          <Route path="/admin/products/:id" element={<ProductForm />} />
          <Route path="/admin/categories" element={<AdminCategories />} />
          <Route path="/admin/vehicles" element={<Vehicles />} />
          <Route path="/admin/add-vehicle" element={<AddVehicle />} />
          <Route path="/admin/compatibility" element={<Mappings />} />
          <Route path="/admin/users" element={<Users />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/orders/:id" element={<OrderView />} />
          <Route path="/admin/reviews" element={<Reviews />} />
          <Route path="/admin/inventory" element={<Inventory />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AdminLayout>
    );
  }

  const secure = (el) => <Private>{el}</Private>;
  return (
    <Layout>
      {/* opacity only: a transform here would break sticky and fixed children */}
      <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/category/:slug" element={<Category />} />
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/compatibility" element={<Compatibility />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/garage" element={secure(<Garage />)} />
          <Route path="/wishlist" element={secure(<Wishlist />)} />
          <Route path="/cart" element={secure(<Cart />)} />
          <Route path="/checkout" element={secure(<Checkout />)} />
          <Route path="/order-success/:number" element={secure(<OrderSuccess />)} />
          <Route path="/orders" element={secure(<Orders />)} />
          <Route path="/orders/:number" element={secure(<OrderDetails />)} />
          <Route path="/profile" element={secure(<Profile />)} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.div>
    </Layout>
  );
}
