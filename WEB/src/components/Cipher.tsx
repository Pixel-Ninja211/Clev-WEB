import { useEffect, useState } from 'react';

/** Text that starts as flickering ones and zeros and settles left to right. */
export default function Cipher({ text, animate }: { text: string; animate: boolean }) {
  const [step, setStep] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (step >= text.length) return;
    const t = window.setTimeout(() => setStep(step + 1), 90);
    return () => window.clearTimeout(t);
  }, [step, text.length]);
  const shown = text.slice(0, step) + text.slice(step).replace(/[^ ]/g, () => (Math.random() < 0.5 ? '0' : '1'));
  return <span className="boot-cipher" aria-label={text}>{shown}</span>;
}
