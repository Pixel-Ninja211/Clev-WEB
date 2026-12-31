import { useEffect, useRef } from 'react';
import { toBytes } from '../lib/binary';

const CELL = 16;

/** Falling binary. Read any column from the top and it spells one of the messages. */
export default function Rain({ messages, animate, className }: { messages: string[]; animate: boolean; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = messages.join('|');

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const streams = key.split('|').map((m) => toBytes(`${m}  `).join(''));
    let columns: { bits: string; head: number; speed: number; tail: number }[] = [];
    let rows = 0;
    let frame = 0;
    let last = 0;

    const draw = () => {
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      columns.forEach((c, x) => {
        for (let i = 0; i < c.tail; i++) {
          const row = Math.floor(c.head) - i;
          if (row < 0 || row >= rows) continue;
          ctx.fillStyle = i === 0 ? '#eafff0' : `rgba(65, 255, 130, ${(1 - i / c.tail) * 0.75})`;
          ctx.fillText(c.bits[row % c.bits.length], x * CELL + CELL / 2, row * CELL);
        }
      });
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      el.width = el.clientWidth * ratio;
      el.height = el.clientHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = '13px "Roboto Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      rows = Math.ceil(el.clientHeight / CELL);
      columns = Array.from({ length: Math.ceil(el.clientWidth / CELL) }, (_, i) => ({
        bits: streams[i % streams.length],
        head: Math.random() * rows * 1.6 - rows * 0.4,
        speed: 0.25 + Math.random() * 0.55,
        tail: 8 + Math.floor(Math.random() * 18),
      }));
      draw();
    };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - last < 60) return;
      last = time;
      for (const c of columns) {
        c.head += c.speed;
        if (c.head - c.tail > rows) c.head = -Math.random() * rows * 0.5;
      }
      draw();
    };

    // Inside a dialog the canvas has no size until it opens, so watch the element itself.
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    if (animate) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [key, animate]);

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
