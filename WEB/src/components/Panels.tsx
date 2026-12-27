import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Data, uid } from '../lib/store';
import { safeUrl } from '../lib/tools';
import { getWeather, Weather } from '../lib/weather';

export function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <header><h2>{title}</h2>{aside}</header>
      {children}
    </section>
  );
}

function AddForm({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [value, setValue] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) onAdd(value.trim());
    setValue('');
  };
  return (
    <form onSubmit={submit}>
      <input className="field" value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </form>
  );
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button className="remove" onClick={onClick} aria-label={`Remove ${label}`}>×</button>
);

export function WeatherPanel() {
  const [city, setCity] = useState(() => localStorage.getItem('CLEV_CITY') ?? '');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!city) return;
    let current = true;
    const refresh = () =>
      getWeather(city).then(
        (w) => { if (current) { setWeather(w); setError(''); } },
        (e: Error) => { if (current) setError(e.message); },
      );
    refresh();
    const t = window.setInterval(refresh, 15 * 60_000);
    return () => { current = false; window.clearInterval(t); };
  }, [city]);

  return (
    <Panel title="Environment">
      {weather && (
        <div>
          <p className="display text-4xl text-white">{weather.temperature}°<span className="ml-2 text-base text-accent">{weather.condition}</span></p>
          <p className="muted">{weather.place} · H {weather.high}° L {weather.low}° · rain {weather.rainChance}%</p>
        </div>
      )}
      {error && <p className="muted">{error}</p>}
      <AddForm placeholder={city ? 'Change city…' : 'Enter your city…'} onAdd={(v) => { localStorage.setItem('CLEV_CITY', v); setCity(v); }} />
    </Panel>
  );
}

type Props = { data: Data; set: (patch: Partial<Data>) => void; now: number };

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  return [h || null, Math.floor(s / 60) % 60, s % 60].filter((x) => x !== null).map((x) => String(x).padStart(2, '0')).join(':');
};

export function TimerPanel({ data, set, now }: Props) {
  return (
    <Panel title="Timers">
      {!data.timers.length && <p className="muted">Say “set a timer for 10 minutes”.</p>}
      <ul>
        {data.timers.map((t) => (
          <li key={t.id}>
            <span className="truncate">{t.label}</span>
            <span className="display ml-auto text-accent">{clock(t.endsAt - now)}</span>
            <Remove label={t.label} onClick={() => set({ timers: data.timers.filter((x) => x.id !== t.id) })} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function TaskPanel({ data, set }: Props) {
  const open = data.tasks.filter((t) => !t.done).length;
  return (
    <Panel title="Tasks" aside={<span className="muted">{open} open</span>}>
      <ul>
        {data.tasks.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => set({ tasks: data.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })} />
              <span className={t.done ? 'line-through opacity-40' : ''}>{t.text}</span>
            </label>
            <Remove label={t.text} onClick={() => set({ tasks: data.tasks.filter((x) => x.id !== t.id) })} />
          </li>
        ))}
      </ul>
      <AddForm placeholder="Add a task…" onAdd={(text) => set({ tasks: [...data.tasks, { id: uid(), text, done: false }] })} />
    </Panel>
  );
}

export function LinkPanel({ data, set }: Props) {
  const [error, setError] = useState('');
  const add = (raw: string) => {
    try {
      const url = safeUrl(raw);
      const name = new URL(url).hostname.replace(/^www\./, '').split('.')[0];
      set({ links: [...data.links, { id: uid(), name, url }] });
      setError('');
    } catch {
      setError('That is not a web address.');
    }
  };
  return (
    <Panel title="Quick links">
      <ul className="grid grid-cols-2 gap-2 !space-y-0">
        {data.links.map((l) => (
          <li key={l.id} className="tile">
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate capitalize">{l.name}</a>
            <Remove label={l.name} onClick={() => set({ links: data.links.filter((x) => x.id !== l.id) })} />
          </li>
        ))}
      </ul>
      {error && <p className="muted">{error}</p>}
      <AddForm placeholder="Pin a site…" onAdd={add} />
    </Panel>
  );
}

export function MemoryPanel({ data, set }: Props) {
  return (
    <Panel title="Memory">
      {!data.memories.length && <p className="muted">Say “remember that…” and it stays here.</p>}
      <ul>
        {data.memories.map((m, i) => (
          <li key={`${i}-${m}`}>
            <span>{m}</span>
            <Remove label={m} onClick={() => set({ memories: data.memories.filter((_, j) => j !== i) })} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
