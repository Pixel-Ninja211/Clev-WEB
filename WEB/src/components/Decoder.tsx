import { useEffect, useRef, useState } from 'react';
import { toBytes } from '../lib/binary';
import Rain from './Rain';

/** A full-screen intercepted message: bytes of binary turning into letters one at a time. */
export default function Decoder({ message, rain, animate, onClose }: { message: string; rain: string[]; animate: boolean; onClose: () => void }) {
  const bytes = toBytes(message);
  const letters = Array.from(message);
  // One byte per letter for plain ASCII; other names are shown whole once decoded.
  const plain = bytes.length === letters.length;
  const [done, setDone] = useState(animate ? 0 : bytes.length);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (done >= bytes.length) return;
    const t = window.setTimeout(() => setDone(done + 1), done ? 170 : 1400);
    return () => window.clearTimeout(t);
  }, [done, bytes.length]);

  return (
    <dialog ref={dialog} className="decoder" onClose={onClose} aria-label="Decoded signal">
      <Rain messages={rain} animate={animate} className="rain-full" />
      <div className="decoder-box">
        <p className="decoder-label">{done < bytes.length ? 'decoding signal…' : 'signal decoded'}</p>
        <div className="decoder-grid">
          {bytes.map((b, i) => (
            <span key={i} className={i < done ? 'solved' : ''}>
              <small>{b}</small>
              <b>{i < done && plain ? (letters[i] === ' ' ? '␣' : letters[i]) : '·'}</b>
            </span>
          ))}
        </div>
        <p className="decoder-message" role="status">{done >= bytes.length ? message : '\u00a0'}</p>
        <button className="btn" autoFocus onClick={() => dialog.current?.close()}>close</button>
      </div>
    </dialog>
  );
}
