const rand = (min, max) => min + Math.random() * (max - min);

const STARS = Array.from({ length: 90 }, (_, id) => ({
  id,
  style: {
    left: `${rand(0, 100)}%`,
    top: `${rand(0, 100)}%`,
    width: `${rand(1, 3)}px`,
    animationDuration: `${rand(2, 5)}s, ${rand(8, 18)}s`,
    animationDelay: `-${rand(0, 5)}s, -${rand(0, 10)}s`,
  },
}));

export default function Stars() {
  return (
    <div className="stars-bg" aria-hidden="true">
      {STARS.map((s) => <i key={s.id} style={s.style} />)}
      <b /><b /><b />
    </div>
  );
}