import { FormEvent, useEffect, useRef, useState } from 'react';
import { Settings } from '../lib/store';
import Cipher from './Cipher';
import Rain from './Rain';
import { signals } from '../lib/binary';

// A square lattice of dots, keeping only those that fall inside a ring.
const dots: { x: number; y: number }[] = [];
for (let x = -99; x <= 99; x += 4.4) {
  for (let y = -99; y <= 99; y += 4.4) {
    const r = Math.hypot(x, y);
    if (r > 86.5 && r < 100) dots.push({ x, y });
  }
}

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const parts = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0'));
  return <span className="boot-clock">[ {parts.join(' : ')} ]</span>;
}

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
  const name = settings.userName || draft.userName.trim();
  const log: [string, string][] = [
    ['head', '■ boot.log [許可が必要です]'],
    ['dim', '▼ AUTHENTICATING'],
    ['dim in2', `► User ID: [${'█'.repeat(11)}] :: [VERIFIED]`],
    ['dim in1', `► [${lines[0]}]`],
    ['dim in1', `► [${lines[1]}]`],
    ['dim in2', 'retrieving session data...'],
    ['gap', ''],
    ...lines.slice(2).map((l): [string, string] => ['', `${l}  :: [OK]`]),
    ['in3', 'synced with CLEV.OS (v.2.0) [LATEST VER]  ☆'],
  ];
  const ready = shown >= log.length;
  const next = () => setPhase(firstRun ? 'setup' : 'log');

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (phase === 'welcome') {
      const t = window.setTimeout(next, 3200);
      return () => window.clearTimeout(t);
    }
    if (phase !== 'log') return;
    if (ready) return enter.current?.focus();
    const t = window.setTimeout(() => setShown(shown + 1), 240);
    return () => window.clearTimeout(t);
  }, [phase, shown, ready]);

  const back = () => { setShown(animate ? 0 : 99); setPhase(firstRun ? 'setup' : 'welcome'); };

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
          <Rain messages={signals(settings.userName)} animate={animate} className="rain-boot" />
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {dots.map((d) => <circle key={`${d.x},${d.y}`} cx={d.x} cy={d.y} r=".42" />)}
          </svg>
          <span className="boot-hello">{firstRun ? 'New connection,' : 'Welcome back,'}</span>
          <strong>{firstRun ? 'IDENTIFY' : settings.userName}</strong>
          <Cipher text={signals(settings.userName)[0]} animate={animate} />
          <span className="boot-brand">CLEV.OS<Clock /></span>
        </button>
      )}

      {phase === 'setup' && (
        <form className="boot-log space-y-4" onSubmit={submit}>
          <p className="boot-tab">■ setup.cfg</p>
          {field('userName', '► choose your username', 'your name')}
          {field('geminiKey', '► Gemini API key (the AI brain)', 'optional, add later in Settings', true)}
          <a className="boot-help" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">get a free key ↗</a>
          {field('elevenKey', '► ElevenLabs key (richer voice)', 'optional', true)}
          <p className="boot-note">Saved only in this browser.</p>
          <div className="flex justify-end"><button type="submit" className="boot-connect">connect &gt;</button></div>
        </form>
      )}

      {phase === 'log' && (
        <div className="boot-screen">
          <div className="boot-lines">
            {log.slice(0, shown).map(([style, text], i) => <p key={i} className={`boot-line ${style}`}>{text}</p>)}
          </div>
          <p className={`boot-bar ${ready ? '' : 'invisible'}`}>❖ connection has been approved, {name} ❖</p>
          <div className="boot-nav">
            <button onClick={back}>&lt; back</button>
            <button ref={enter} onClick={onDone}>{ready ? 'enter >' : 'skip >'}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
