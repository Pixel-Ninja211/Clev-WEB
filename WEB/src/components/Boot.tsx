import { FormEvent, useEffect, useRef, useState } from 'react';
import { Settings } from '../lib/store';

const dots = Array.from({ length: 3 }, (_, ring) =>
  Array.from({ length: 120 - ring * 8 }, (_, i) => {
    const a = (i / (120 - ring * 8)) * Math.PI * 2;
    const r = 96 - ring * 4;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, key: `${ring}-${i}` };
  }),
).flat();

interface Props {
  settings: Settings;
  firstRun: boolean;
  lines: string[];
  animate: boolean;
  onSave: (patch: Partial<Settings>) => void;
  onDone: () => void;
}

/** Start-up screen: welcome, first-time setup, then a short log of what is loaded. */
export default function Boot({ settings, firstRun, lines, animate, onSave, onDone }: Props) {
  const [phase, setPhase] = useState<'welcome' | 'setup' | 'log'>(animate ? 'welcome' : firstRun ? 'setup' : 'log');
  const [shown, setShown] = useState(animate ? 0 : 99);
  const [draft, setDraft] = useState({ userName: settings.userName, geminiKey: settings.geminiKey, elevenKey: settings.elevenKey });
  const dialog = useRef<HTMLDialogElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const ready = shown >= lines.length;
  const next = () => setPhase(firstRun ? 'setup' : 'log');

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (phase === 'welcome') {
      const t = window.setTimeout(next, 2200);
      return () => window.clearTimeout(t);
    }
    if (phase !== 'log') return;
    if (ready) return enter.current?.focus();
    const t = window.setTimeout(() => setShown(shown + 1), 320);
    return () => window.clearTimeout(t);
  }, [phase, shown, ready]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const userName = draft.userName.trim();
    if (!userName) return;
    onSave({ userName, geminiKey: draft.geminiKey.trim(), elevenKey: draft.elevenKey.trim() });
    setPhase('log');
  };

  const field = (key: keyof typeof draft, label: string, placeholder: string, secret = false) => (
    <label className="block">
      <span className="boot-label">{label}</span>
      <input className="field" type={secret ? 'password' : 'text'} value={draft[key]} placeholder={placeholder}
        autoComplete="off" spellCheck={false} required={key === 'userName'} autoFocus={key === 'userName'} maxLength={key === 'userName' ? 24 : undefined}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  );

  return (
    <dialog ref={dialog} className="boot" onCancel={(e) => e.preventDefault()} onClose={onDone} aria-label="CLEV start-up">
      {phase === 'welcome' && (
        <button className="boot-welcome" onClick={next}>
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {dots.map((d) => <circle key={d.key} cx={d.x} cy={d.y} r=".55" />)}
          </svg>
          <span className="opacity-50">{firstRun ? 'New connection' : 'Welcome back,'}</span>
          <strong>{firstRun ? 'IDENTIFY' : settings.userName}</strong>
          <small>CLEV.OS</small>
        </button>
      )}

      {phase === 'setup' && (
        <form className="boot-log space-y-4" onSubmit={submit}>
          <p className="boot-tab">SETUP</p>
          {field('userName', '► choose your username', 'your name')}
          {field('geminiKey', '► Gemini API key (the AI brain)', 'optional, add later in Settings', true)}
          <a className="boot-help" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">get a free key ↗</a>
          {field('elevenKey', '► ElevenLabs key (richer voice)', 'optional', true)}
          <p className="boot-note">Saved only in this browser.</p>
          <div className="flex justify-end"><button type="submit" className="btn btn-primary">connect &gt;</button></div>
        </form>
      )}

      {phase === 'log' && (
        <div className="boot-log">
          <p>■ boot.log</p>
          {lines.slice(0, shown).map((line) => <p key={line} className="boot-line">► {line}</p>)}
          {ready && <p className="boot-bar">❖ ready when you are, {settings.userName} ❖</p>}
          <div className="mt-8 flex justify-end">
            <button ref={enter} className="boot-enter" onClick={onDone}>{ready ? 'enter >' : 'skip >'}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
