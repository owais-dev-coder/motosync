import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, token } from '../api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const readCompare = () => {
  try { return JSON.parse(localStorage.getItem('motosync_compare') || '[]').filter(Number.isInteger).slice(0, 4); }
  catch { return []; }
};
const EMPTY = { cart_count: 0, wishlist_count: 0 };

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState(EMPTY);
  const [compare, setCompare] = useState(readCompare);
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();

  const notify = useCallback((message, type = 'success') => {
    const id = ++nextId.current;
    setToasts((list) => [...list.slice(-3), { id, message, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200);
  }, []);

  const signedOut = useCallback(() => { token.set(null); setUser(null); setCounts(EMPTY); }, []);

  const refreshCounts = useCallback(() => api('/counts')
    .then((d) => setCounts({ cart_count: d.cart_count, wishlist_count: d.wishlist_count }))
    .catch(() => {}), []);

  useEffect(() => {
    window.addEventListener('motosync:signed-out', signedOut);
    if (!token.get()) setReady(true);
    else api('/auth/me').then((d) => { setUser(d.user); refreshCounts(); }).catch(() => {}).finally(() => setReady(true));
    return () => window.removeEventListener('motosync:signed-out', signedOut);
  }, [signedOut, refreshCounts]);

  useEffect(() => { localStorage.setItem('motosync_compare', JSON.stringify(compare)); }, [compare]);

  const signIn = useCallback(({ token: value, user: who }) => { token.set(value); setUser(who); refreshCounts(); }, [refreshCounts]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    signedOut();
    navigate('/login');
  }, [navigate, signedOut]);

  const needLogin = useCallback(() => {
    notify('Please sign in first.', 'error');
    navigate('/login', { state: { from: location.pathname + location.search } });
  }, [navigate, notify, location]);

  const addToCart = useCallback(async (productId) => {
    if (!token.get()) return needLogin();
    try {
      const d = await api('/cart', { method: 'POST', body: { product_id: productId, quantity: 1 } });
      setCounts({ cart_count: d.cart_count, wishlist_count: d.wishlist_count });
      notify(d.message);
    } catch (e) { notify(e.message, 'error'); }
    return undefined;
  }, [needLogin, notify]);

  const toggleWishlist = useCallback(async (productId) => {
    if (!token.get()) { needLogin(); return false; }
    try {
      const d = await api('/wishlist/toggle', { method: 'POST', body: { product_id: productId } });
      setCounts((c) => ({ ...c, wishlist_count: d.wishlist_count }));
      notify(d.message);
      return true;
    } catch (e) { notify(e.message, 'error'); return false; }
  }, [needLogin, notify]);

  const toggleCompare = useCallback((productId) => {
    if (compare.includes(productId)) {
      setCompare(compare.filter((id) => id !== productId));
      notify('Product removed from comparison.');
    } else if (compare.length >= 4) {
      notify('You can compare up to 4 products at a time.', 'error');
    } else {
      setCompare([...compare, productId]);
      notify('Product added to comparison.');
    }
  }, [compare, notify]);

  const value = useMemo(() => ({
    user, setUser, ready, counts, setCounts, refreshCounts, compare, setCompare, toggleCompare,
    notify, signIn, logout, addToCart, toggleWishlist,
  }), [user, ready, counts, refreshCounts, compare, toggleCompare, notify, signIn, logout, addToCart, toggleWishlist]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout className={`toast ${t.type}`}
              initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}>
              <i className={`bi ${t.type === 'error' ? 'bi-exclamation-circle' : 'bi-check-circle-fill'}`} />
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
