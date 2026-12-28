import { useEffect, useRef, useState } from 'react';
import * as T from 'three';

/** Procedural wheel and brake assembly. Drag to rotate, button to take it apart. */
export default function Hero3D() {
  const stage = useRef(null);
  const exploded = useRef(0);
  const [apart, setApart] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setFailed(true); return undefined; }
    const el = renderer.domElement;
    el.setAttribute('aria-label', 'Interactive 3D wheel and brake assembly. Drag to rotate.');
    stage.current.prepend(el);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 100);

    const studio = new T.Scene();
    studio.background = new T.Color(0x15181b);
    [[0xffffff, 0, 8, 2, 10, 3], [0xff4a40, -9, 0, -2, 3, 8], [0xbfd4ff, 9, 2, 3, 3, 9], [0xffffff, 0, 1, 10, 7, 2.5], [0x777777, 0, -8, 3, 12, 4]].forEach(([color, x, y, z, w, h]) => {
      const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    });
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.03).texture;
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 6, 6);
    scene.add(key);

    const mat = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness });
    const rubber = mat(0x0c0d0e, 0.1, 0.8);
    rubber.side = T.DoubleSide;
    const alloy = mat(0xf2f5f8, 0.9, 0.2), steel = mat(0x7d8288, 1, 0.38), dark = mat(0x1a1d20, 0.8, 0.45), red = mat(0xd3201c, 0.45, 0.28);
    const circle = (path, x, y, r) => { path.absarc(x, y, r, 0, Math.PI * 2, false); return path; };
    const extrude = (shape, depth, bevel) => {
      const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 48 });
      g.translate(0, 0, -depth / 2);
      return g;
    };
    const ring = (outer, inner, depth, material) => {
      const s = circle(new T.Shape(), 0, 0, outer);
      s.holes.push(circle(new T.Path(), 0, 0, inner));
      return new T.Mesh(extrude(s, depth, 0.025), material);
    };

    const assembly = new T.Group();
    const parts = [];
    scene.add(assembly);
    const part = (z, spread) => {
      const g = new T.Group();
      g.userData = { z, spread };
      assembly.add(g);
      parts.push(g);
      return g;
    };

    const tyre = part(0.15, 2.3);
    const profile = [[1.62, -0.42], [1.9, -0.5], [2.14, -0.4], [2.2, -0.24], [2.2, 0.24], [2.14, 0.4], [1.9, 0.5], [1.62, 0.42]].map(([x, y]) => new T.Vector2(x, y));
    const body = new T.Mesh(new T.LatheGeometry(profile, 96), rubber);
    body.rotation.x = Math.PI / 2;
    tyre.add(body);
    const block = new T.BoxGeometry(0.1, 0.05, 0.2);
    for (let i = 0; i < 64; i += 1) {
      [-0.13, 0.13].forEach((off, row) => {
        const a = ((i + row * 0.5) / 64) * Math.PI * 2;
        const m = new T.Mesh(block, rubber);
        m.position.set(Math.cos(a) * 2.21, Math.sin(a) * 2.21, off);
        m.rotation.z = a + Math.PI / 2;
        tyre.add(m);
      });
    }

    const rim = part(0.3, 1.15);
    rim.add(ring(1.68, 1.48, 0.45, alloy));
    for (let s = 0; s < 5; s += 1) {
      const spoke = new T.Group();
      spoke.rotation.z = (s / 5) * Math.PI * 2;
      [-1, 1].forEach((side) => {
        const bar = new T.Mesh(new T.BoxGeometry(0.13, 1.28, 0.13), alloy);
        bar.position.set(side * 0.16, 0.9, 0.08);
        bar.rotation.z = -side * 0.1;
        spoke.add(bar);
      });
      rim.add(spoke);
    }
    rim.add(ring(0.46, 0.14, 0.22, alloy));
    for (let n = 0; n < 5; n += 1) {
      const nut = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.14, 6), dark);
      const a = (n / 5) * Math.PI * 2 + 0.6;
      nut.rotation.x = Math.PI / 2;
      nut.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.2);
      rim.add(nut);
    }

    const disc = part(-0.12, -0.15);
    const face = circle(new T.Shape(), 0, 0, 1.34);
    face.holes.push(circle(new T.Path(), 0, 0, 0.55));
    [[0.8, 0], [1.0, 0.17], [1.18, 0.34]].forEach(([radius, offset]) => {
      for (let h = 0; h < 14; h += 1) {
        const a = (h / 14) * Math.PI * 2 + offset;
        face.holes.push(circle(new T.Path(), Math.cos(a) * radius, Math.sin(a) * radius, 0.05));
      }
    });
    disc.add(new T.Mesh(extrude(face, 0.12, 0.015), steel), ring(0.6, 0.16, 0.26, dark));

    const caliper = part(-0.12, -1.25);
    const arc = new T.Shape();
    arc.absarc(0, 0, 1.45, -0.55, 0.55, false);
    arc.absarc(0, 0, 0.98, 0.55, -0.55, true);
    caliper.add(new T.Mesh(extrude(arc, 0.34, 0.06), red));
    const hub = part(-0.45, -2.1);
    hub.add(ring(0.7, 0.2, 0.18, dark), ring(0.34, 0.16, 0.6, steel));

    let open = calm ? 0 : 1.4, yaw = -0.55, pitch = 0.12, drag = null, spin = 0, visible = true, frame = 0;
    const draw = (dt) => {
      const target = exploded.current;
      open += (target - open) * (calm ? 1 : Math.min(1, dt * 3.5));
      if (!calm) spin -= dt * 0.55 * (1 - Math.min(1, Math.abs(open)));
      parts.forEach((p) => {
        p.position.z = p.userData.z + p.userData.spread * open;
        if (p !== caliper && p !== hub) p.rotation.z = spin;
      });
      assembly.rotation.set(pitch, yaw - open * 0.45, 0);
      camera.position.set(0, 0, (9.3 + Math.max(0, open) * 3.4) * Math.max(1, 1 / camera.aspect));
      renderer.render(scene, camera);
    };

    const down = (e) => { drag = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return;
      yaw += (e.clientX - drag[0]) * 0.008;
      pitch = Math.max(-0.7, Math.min(0.7, pitch + (e.clientY - drag[1]) * 0.005));
      drag = [e.clientX, e.clientY];
    };
    const up = () => { drag = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = stage.current;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      draw(0);
    });
    resize.observe(stage.current);
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    seen.observe(stage.current);

    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(Math.max(0, now - last) / 1000, 0.05);
      last = now;
      if (visible && !document.hidden) draw(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      scene.traverse((o) => o.geometry?.dispose());
      pmrem.dispose();
      renderer.dispose();
      el.remove();
    };
  }, []);

  const toggle = () => { exploded.current = apart ? 0 : 1; setApart(!apart); };

  return (
    <div className="stage" ref={stage}>
      {failed && <i className="bi bi-gear-wide-connected stage-fallback" />}
      <div className="stage-bar">
        <span>Drag to turn it</span>
        <button type="button" className="btn small" aria-pressed={apart} onClick={toggle}>{apart ? 'Put it together' : 'Take it apart'}</button>
      </div>
    </div>
  );
}
