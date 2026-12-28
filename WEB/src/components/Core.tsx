import { useEffect, useRef } from 'react';

export type CoreState = 'idle' | 'listening' | 'thinking' | 'speaking';

const SPEED = { idle: 1, listening: 1.6, thinking: 4, speaking: 2.2 };
const TAU = Math.PI * 2;

/** Repeatable pseudo-random numbers, so the structure looks the same on every visit. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function build() {
  const r = seeded(42);
  // Circuit-like shards arranged in broken rings.
  const shards = Array.from({ length: 1600 }, () => {
    const band = [0.5, 0.64, 0.76, 0.86][Math.floor(r() * 4)];
    return {
      radius: band + (r() - 0.5) * 0.07,
      angle: r() * TAU,
      length: 0.012 + r() ** 3 * 0.16,
      width: 0.4 + r() * 1.6,
      radial: r() < 0.28,
      speed: (band > 0.7 ? -1 : 1) * (0.04 + (1 - band) * 0.12),
      alpha: 0.25 + r() * 0.75,
      phase: r() * TAU,
    };
  });
  // Points on a sphere, for depth inside the rings.
  const dust = Array.from({ length: 700 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 700;
    return { y, ring: Math.sqrt(1 - y * y), angle: i * 2.39996 };
  });
  return { shards, dust };
}

/** The living core. Colour follows the theme; speed and brightness follow what CLEV is doing. */
export default function Core({ state, onClick }: { state: CoreState; onClick: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const { shards, dust } = build();
    let frame = 0;
    let last = performance.now();
    let time = 0;
    let speed = 1;
    let energy = 0;
    let spin = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const mode = stateRef.current;
      const still = document.documentElement.dataset.motion === 'off';
      speed += (SPEED[mode] - speed) * Math.min(1, dt * 2);
      time += still ? 0 : dt * speed;
      // The whole orb turns once every 40 seconds, a little faster when busy.
      spin += still ? 0 : dt * (TAU / 40) * (0.7 + speed * 0.3);

      const size = el.clientWidth;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(size * ratio)) el.width = el.height = Math.round(size * ratio);
      const R = size / 2;
      const rgb = getComputedStyle(el).color.match(/\d+/g)!.slice(0, 3).join(',');
      const ink = (a: number) => `rgba(${rgb},${a})`;
      const active = mode === 'speaking' || mode === 'listening';
      energy += ((active ? 1 : 0) - energy) * Math.min(1, dt * 3); // ease in and out
      const talk = still ? 0 : energy * (0.5 + 0.5 * Math.abs(Math.sin(now / 160) * Math.sin(now / 370)));

      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, size, size);
      g.translate(R, R);
      g.rotate(spin);
      if (document.documentElement.dataset.theme === 'neon') g.scale(0.9, 0.9); // room for the dotted orbit
      g.globalCompositeOperation = 'lighter';

      const arc = (radius: number, from: number, sweep: number, width: number, alpha: number) => {
        g.beginPath();
        g.arc(0, 0, radius * R, from, from + sweep);
        g.lineWidth = width;
        g.strokeStyle = ink(alpha);
        g.stroke();
      };

      // Outer dial
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * TAU + time * 0.03;
        const inner = i % 10 === 0 ? 0.91 : 0.945;
        g.beginPath();
        g.moveTo(Math.cos(a) * R * inner, Math.sin(a) * R * inner);
        g.lineTo(Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97);
        g.lineWidth = 1;
        g.strokeStyle = ink(i % 10 === 0 ? 0.7 : 0.25);
        g.stroke();
      }
      for (let i = 0; i < 3; i++) arc(0.99, time * 0.15 + (i * TAU) / 3, 0.9, 2, 0.6);

      // Shard rings
      for (const s of shards) {
        const a = s.angle + time * s.speed;
        const alpha = s.alpha * (0.65 + 0.35 * Math.sin(now / 420 + s.phase)) * (1 + talk * 0.5);
        const radius = s.radius * (1 + talk * 0.035 * Math.sin(s.angle * 9 + now / 110));
        if (s.radial) {
          g.beginPath();
          g.moveTo(Math.cos(a) * R * radius, Math.sin(a) * R * radius);
          g.lineTo(Math.cos(a) * R * (radius + s.length * 0.6), Math.sin(a) * R * (radius + s.length * 0.6));
          g.lineWidth = s.width * 0.7;
          g.strokeStyle = ink(alpha);
          g.stroke();
        } else {
          arc(radius, a, s.length, s.width, alpha);
        }
      }
      for (const radius of [0.5, 0.64, 0.76, 0.86]) arc(radius, 0, TAU, 0.6, 0.14);

      // Dotted orbit in the second neon colour
      if (document.documentElement.dataset.theme === 'neon') {
        const second = getComputedStyle(el).getPropertyValue('--accent2').trim().split(/\s+/).join(',');
        g.fillStyle = `rgba(${second},.85)`;
        for (let ring = 0; ring < 2; ring++) {
          const count = 96 - ring * 10;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * TAU - spin * (1.6 + ring * 0.5);
            const radius = R * (1.035 + ring * 0.05);
            g.fillRect(Math.cos(a) * radius, Math.sin(a) * radius, 1.8, 1.8);
          }
        }
      }

      // Uneven spurs on one side, so the rotation is easy to see
      for (let i = 0; i < 22; i++) {
        const a = -0.6 + i * 0.055;
        const reach = 0.93 + 0.05 * Math.abs(Math.sin(i * 2.7));
        g.beginPath();
        g.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
        g.lineTo(Math.cos(a) * R * reach, Math.sin(a) * R * reach);
        g.lineWidth = i % 4 === 0 ? 2.4 : 1;
        g.strokeStyle = ink(0.25 + 0.35 * Math.abs(Math.sin(i * 1.9)));
        g.stroke();
      }
      arc(0.8, -0.6, 1.16, 2.5, 0.7);

      // Rotating sphere of dust
      g.fillStyle = ink(1);
      for (const d of dust) {
        const a = d.angle + time * 0.25;
        const depth = Math.sin(a) * d.ring;
        const reach = R * 0.42 * (1 + talk * 0.08);
        g.globalAlpha = 0.12 + 0.4 * (depth + 1) * 0.5;
        g.fillRect(Math.cos(a) * d.ring * reach, (d.y * 0.93 + depth * 0.2) * reach, 1.4, 1.4);
      }
      g.globalAlpha = 1;

      // Tilted energy filaments
      for (let i = 0; i < 5; i++) {
        g.save();
        g.rotate(time * (0.3 + i * 0.07) * (i % 2 ? -1 : 1) + i * 1.3);
        g.scale(1, 0.25 + i * 0.12);
        for (let k = 0; k < 3; k++) arc(0.18 + i * 0.055 + k * 0.006, k * 0.2, 4.2 - k, 1.6 - k * 0.4, 0.55 - k * 0.12);
        g.restore();
      }

      // Heart
      const beat = 0.2 + 0.015 * Math.sin(now / 500) + talk * 0.05;
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, R * beat * 1.8);
      glow.addColorStop(0, 'rgba(255,255,255,.95)');
      glow.addColorStop(0.2, ink(0.8));
      glow.addColorStop(1, ink(0));
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, 0, R * beat * 1.8, 0, TAU);
      g.fill();

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <button className={`core core-${state}`} onClick={onClick} aria-label={state === 'idle' ? 'Talk to CLEV' : `CLEV is ${state}. Tap to stop`}>
      <canvas ref={canvas} />
    </button>
  );
}
