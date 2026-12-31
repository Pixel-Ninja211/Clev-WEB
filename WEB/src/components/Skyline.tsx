// An original neon skyline, generated from a fixed seed so it looks the same on every visit.
let seed = 77;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function row(minHeight: number, maxHeight: number) {
  const buildings: { x: number; w: number; h: number; lights: { x: number; y: number; hot: boolean }[] }[] = [];
  for (let x = 0; x < 1600; ) {
    const w = 46 + Math.floor(random() * 70);
    const h = minHeight + Math.floor(random() * (maxHeight - minHeight));
    const lights = [];
    for (let lx = 8; lx < w - 8; lx += 11) {
      for (let ly = 14; ly < h - 8; ly += 16) if (random() < 0.13) lights.push({ x: x + lx, y: 400 - h + ly, hot: random() < 0.3 });
    }
    buildings.push({ x, w, h, lights });
    x += w + 3;
  }
  return buildings;
}

const far = row(150, 330);
const near = row(60, 200);

export default function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {[far, near].map((buildings, layer) => (
        <g key={layer} className={layer ? 'near' : 'far'}>
          {buildings.map((b, i) => (
            <g key={b.x}>
              <rect x={b.x} y={400 - b.h} width={b.w} height={b.h} />
              {i % 4 === 1 && <rect className="edge" x={b.x} y={400 - b.h} width={b.w} height="2" />}
              {b.lights.map((l) => <rect key={`${l.x},${l.y}`} className={l.hot ? 'light hot' : 'light'} x={l.x} y={l.y} width="4" height="6" />)}
            </g>
          ))}
        </g>
      ))}
      <text className="sign" x="1150" y="95">NIGHT CITY</text>
      <text className="sign hot" x="440" y="120">2077</text>
    </svg>
  );
}
