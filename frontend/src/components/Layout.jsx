import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll } from 'framer-motion';
import { useApp } from '../context/AppContext';
import Effects from './Effects';
const NAV = [['/', 'Home'], ['/shop', 'Shop'], ['/categories', 'Categories'], ['/compatibility', 'Compatibility'], ['/blog', 'Guides'], ['/about', 'About'], ['/contact', 'Contact']];

export const Brand = () => (
  <Link to="/" className="brand"><span className="brand-mark"><i className="bi bi-gear-wide-connected" /></span>Moto<em>Sync</em></Link>
);

function Badge({ to, icon, label, count }) {
  return (
    <Link to={to} className="nav-icon" aria-label={label} title={label}>
      <i className={`bi ${icon}`} />
      {count > 0 && <motion.b key={count} initial={{ scale: 1.8 }} animate={{ scale: 1 }}>{count}</motion.b>}
    </Link>
  );
}

function Navbar() {
  const { user, counts, compare, logout } = useApp();
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { pathname } = useLocation();
  const { scrollYProgress } = useScroll();

  useEffect(() => { setMenu(false); setAccount(false); }, [pathname]);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      setHidden(y > last && y > 120);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`navbar${hidden && !menu && !account ? ' hidden' : ''}`}>
      <motion.div className="progress" style={{ scaleX: scrollYProgress }} />
      <nav className="wrap nav-row" aria-label="Main navigation">
        <Brand />
        <div className={`nav-links${menu ? ' open' : ''}`}>
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              {({ isActive }) => <>{label}{isActive && <motion.span layoutId="underline" className="underline" />}</>}
            </NavLink>
          ))}
        </div>
        <div className="nav-actions">
          <Badge to="/garage" icon="bi-car-front" label="My Garage" />
          <Badge to="/wishlist" icon="bi-heart" label="Wishlist" count={counts.wishlist_count} />
          <Badge to="/compare" icon="bi-bar-chart" label="Compare" count={compare.length} />
          <Badge to="/cart" icon="bi-bag" label="Cart" count={counts.cart_count} />
          {user ? (
            <div className="dropdown">
              <button type="button" className="account-btn" aria-expanded={account} onClick={() => setAccount(!account)}>
                <i className="bi bi-person-circle" /><span>{user.name.trim().split(' ')[0]}</span>
              </button>
              <AnimatePresence>
                {account && (
                  <motion.div className="menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                    <Link to="/profile"><i className="bi bi-person" /> My Profile</Link>
                    {user.role === 'admin' && <Link to="/admin"><i className="bi bi-speedometer2" /> Admin Dashboard</Link>}
                    <Link to="/orders"><i className="bi bi-receipt" /> My Orders</Link>
                    <button type="button" className="danger-text" onClick={logout}><i className="bi bi-box-arrow-right" /> Sign Out</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : <Link to="/login" className="account-btn"><i className="bi bi-person" /><span>Account</span></Link>}
          <button type="button" className="burger" aria-label="Toggle navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <i className={`bi ${menu ? 'bi-x-lg' : 'bi-list'}`} />
          </button>
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  const [top, setTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const col = (title, links) => (
    <div><h4>{title}</h4>{links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}</div>
  );
  return (
    <footer>
      <div className="road" aria-hidden="true"><i className="bi bi-truck" /></div>
      <div className="wrap footer-grid">
        <div><Brand /><p className="muted">Premium automotive parts matched to your vehicle with confidence.</p></div>
        {col('Shop', [['/shop', 'All Parts'], ['/categories', 'Categories'], ['/compatibility', 'Compatibility'], ['/compare', 'Compare']])}
        {col('Account', [['/garage', 'My Garage'], ['/wishlist', 'Wishlist'], ['/orders', 'Orders'], ['/profile', 'Profile']])}
        <div><h4>Need a hand?</h4><p className="muted">Find the right fit before you buy.</p><Link to="/contact"><i className="bi bi-envelope" /> Contact MotoSync</Link></div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} MotoSync. All rights reserved.</span>
        <span>Built by <strong>Code Weavers</strong> · The Right Part. The Right Fit.</span>
      </div>
      <AnimatePresence>
        {top && (
          <motion.button type="button" className="to-top" aria-label="Back to top" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><i className="bi bi-arrow-up" /></motion.button>
        )}
      </AnimatePresence>
    </footer>
  );
}

export default function Layout({ children }) {
  const { pathname } = useLocation();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Effects />
      <Navbar />
      <main id="main">
        <motion.div key={pathname} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
          {children}
        </motion.div>
      </main>
      <Footer />
    </>
  );
}

