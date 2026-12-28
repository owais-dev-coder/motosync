import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export default function Effects() {
  const glow = useRef(null);
  const [intro, setIntro] = useState(() => {
    try { return !sessionStorage.getItem('intro'); } catch { return true; }
  });

  useEffect(() => {
    if (!intro) return undefined;
    const timer = setTimeout(() => {
      setIntro(false);
      try { sessionStorage.setItem('intro', '1'); } catch { /* storage blocked */ }
    }, 1400);
    return () => clearTimeout(timer);
  }, [intro]);

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return undefined;
    let magnet = null;
    const release = () => { if (magnet) magnet.style.translate = ''; magnet = null; };
    const move = (e) => {
      if (glow.current) {
        glow.current.style.opacity = 1;
        glow.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      }
      const btn = e.target.closest?.('.btn.large, .to-top');
      if (btn !== magnet) release();
      if (!btn) return;
      magnet = btn;
      const b = btn.getBoundingClientRect();
      btn.style.translate = `${(e.clientX - b.left - b.width / 2) * 0.18}px ${(e.clientY - b.top - b.height / 2) * 0.3}px`;
    };
    window.addEventListener('pointermove', move);
    return () => { window.removeEventListener('pointermove', move); release(); };
  }, []);
useEffect(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
  const fly = (e) => {
    const btn = e.target.closest?.('button');
    if (!btn || !/add to cart/i.test(btn.textContent)) return;
    const img = (btn.closest('.card') || document.querySelector('.detail-visual'))?.querySelector('img');
    const cart = document.querySelector('.navbar [aria-label="Cart"]');
    if (!img || !cart) return;

    const from = img.getBoundingClientRect();
    const to = cart.getBoundingClientRect();
    const ghost = img.cloneNode();
    ghost.className = 'fly';
    Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    document.body.appendChild(ghost);

    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = Math.max(to.top, 30) - (from.top + from.height / 2);
    ghost.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${x * 0.5}px, ${y - 80}px) scale(.4) rotate(12deg)`, opacity: 0.9 },
        { transform: `translate(${x}px, ${y}px) scale(.05) rotate(40deg)`, opacity: 0.2 },
      ],
      { duration: 850, easing: 'cubic-bezier(.4,0,.2,1)' },
    ).onfinish = () => ghost.remove();
  };
  document.addEventListener('click', fly, true);
  return () => document.removeEventListener('click', fly, true);
}, []);
  return (
    <>
      <div ref={glow} className="cursor-glow" aria-hidden="true" />
      <AnimatePresence>
        {intro && (
          <motion.div className="splash" exit={{ y: '-100%' }} transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}>
            <motion.i className="bi bi-gear-wide-connected" initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 180 }} transition={{ duration: 1.2 }} />
            <motion.strong initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.12em' }} transition={{ duration: 0.9 }}>MOTOSYNC</motion.strong>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}