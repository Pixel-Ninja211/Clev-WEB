import { useEffect, useRef } from 'react';

export type CoreState = 'idle' | 'listening' | 'thinking' | 'speaking';

const TAU = Math.PI * 2;
const SPEED = { idle: 1, listening: 1.6, thinking: 3.4, speaking: 2 };
const WAVE = { idle: 0.018, listening: 0.07, thinking: 0.035, speaking: 0.085 };

// Points spread evenly over a sphere (Fibonacci lattice).
const POINTS = Array.from({ length: 900 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 900;
  const ring = Math.sqrt(1 - y * y);
  const a = i * 2.399963;
  return [Math.cos(a) * ring, y, Math.sin(a) * ring] as const;
});

/** A calm sphere of light. It turns slowly and ripples when CLEV listens or speaks. */
export default function Core({ state, onClick }: { state: CoreState; onClick: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    let frame = 0;
    let last = performance.now();
    let time = 0;
    let spin = 0;
    let speed = 1;
    let wave = WAVE.idle;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const still = document.documentElement.dataset.motion === 'off';
      const ease = Math.min(1, dt * 3);
      speed += (SPEED[stateRef.current] - speed) * ease;
      wave += (WAVE[stateRef.current] - wave) * ease;
      if (!still) {
        time += dt * speed;
        spin += dt * speed * (TAU / 36);
      }

      const size = el.clientWidth;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(size * ratio)) el.width = el.height = Math.round(size * ratio);
      const R = size / 2;
      const rgb = getComputedStyle(el).color.match(/\d+/g)!.slice(0, 3).join(',');
      const ink = (a: number) => `rgba(${rgb},${a})`;

      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, size, size);
      g.translate(R, R);

      const glow = g.createRadialGradient(0, 0, 0, 0, 0, R);
      glow.addColorStop(0, ink(0.45));
      glow.addColorStop(0.55, ink(0.14));
      glow.addColorStop(1, ink(0));
      g.fillStyle = glow;
      g.fillRect(-R, -R, size, size);

      const cos = Math.cos(spin);
      const sin = Math.sin(spin);
      const tilt = 0.38;
      g.fillStyle = ink(1);
      for (const [x, y, z] of POINTS) {
        const x1 = x * cos - z * sin;
        const z1 = x * sin + z * cos;
        const y1 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
        const depth = (y * Math.sin(tilt) + z1 * Math.cos(tilt) + 1) / 2;
        const ripple = 1 + wave * Math.sin(y * 7 + time * 3) * Math.cos(x * 5 - time * 2);
        const reach = R * 0.66 * ripple;
        g.globalAlpha = 0.3 + 0.7 * depth ** 1.5;
        const dot = Math.max(1, size / 210) * (0.55 + depth);
        g.fillRect(x1 * reach - dot / 2, y1 * reach - dot / 2, dot, dot);
      }
      g.globalAlpha = 1;

      // Bright heart
      const heart = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.22);
      heart.addColorStop(0, 'rgba(255,255,255,.9)');
      heart.addColorStop(0.25, ink(0.75));
      heart.addColorStop(1, ink(0));
      g.fillStyle = heart;
      g.beginPath();
      g.arc(0, 0, R * 0.22, 0, TAU);
      g.fill();

      // Two thin orbits, each with one travelling light.
      [[0.84, -0.42, 0.34, 0.5], [0.94, 0.55, 0.22, -0.32]].forEach(([radius, lean, squash, pace]) => {
        g.save();
        g.rotate(lean);
        g.beginPath();
        g.ellipse(0, 0, R * radius, R * radius * squash, 0, 0, TAU);
        g.lineWidth = 1;
        g.strokeStyle = ink(0.45);
        g.stroke();
        const a = time * pace;
        g.beginPath();
        g.arc(Math.cos(a) * R * radius, Math.sin(a) * R * radius * squash, Math.max(2, size / 130), 0, TAU);
        g.shadowColor = ink(1);
        g.shadowBlur = 12;
        g.fill();
        g.restore();
      });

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
