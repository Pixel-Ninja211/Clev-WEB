import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Boot from './components/Boot';
import Core, { CoreState } from './components/Core';
import Icon from './components/Icon';
import { LinkPanel, MemoryPanel, TaskPanel, TimerPanel, WeatherPanel } from './components/Panels';
import SettingsDialog from './components/SettingsDialog';
import { converse, searchWeb } from './lib/gemini';
import { offlineReply } from './lib/offline';
import { Data, DEFAULT_LINKS, DEFAULT_SETTINGS, load, Message, Settings, uid, useStored } from './lib/store';
import { ToolContext } from './lib/tools';
import { useListener, useSpeaker } from './lib/voice';

// Spelled out so Tailwind keeps these classes in the build.
const BUBBLE = { user: 'msg msg-user', assistant: 'msg msg-assistant', notice: 'msg msg-notice' };

const THEMES = ['neon', 'mono', 'gold', 'cyan'] as const;

const seenBoot = () => { try { return !!sessionStorage.getItem('CLEV_BOOTED'); } catch { return false; } };

const SUGGESTIONS = [
  ['Weather', "What's the weather like?"],
  ['Timer', 'Set a timer for 5 minutes'],
  ['Task', 'Add "review the build" to my tasks'],
  ['Time', 'What time is it?'],
];

// Carries over bookmarks and memories saved by the previous version of the site.
const initialData = (): Data => ({
  tasks: [],
  timers: [],
  memories: load<string[]>('CLEV_MEMORIES', []),
  links: load('CLEV_BOOKMARKS', DEFAULT_LINKS),
});

function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1175, 880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.2);
    });
    window.setTimeout(() => ctx.close(), 1500);
  } catch { /* audio unavailable */ }
}

function Readout({ label, value, level }: { label: string; value: string; level: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <div className="meter"><i style={{ width: `${level * 100}%` }} /></div>
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useStored<Settings>('CLEV_SETTINGS', () => DEFAULT_SETTINGS);
  const [data, setData] = useStored<Data>('CLEV_DATA', initialData);
  const [messages, setMessages] = useStored<Message[]>('CLEV_CHAT', () => []);
  useEffect(() => setMessages((all) => all.filter((m) => m.text)), [setMessages]); // leftovers from a mid-reply reload
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [view, setView] = useState<'chat' | 'panels'>('chat');
  const [now, setNow] = useState(Date.now());
  const [theme, setTheme] = useStored<(typeof THEMES)[number]>('CLEV_LOOK', () => 'neon');
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  const [firstRun] = useState(() => !load('CLEV_READY', false));
  const [booting, setBooting] = useState(() => firstRun || !seenBoot());
  const userName = settings.userName;
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  const motion = settings.motion ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { document.documentElement.dataset.motion = motion ? 'on' : 'off'; }, [motion]);

  const dataRef = useRef(data);
  dataRef.current = data;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const running = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLInputElement>(null);

  const set = useCallback((patch: Partial<Data>) => {
    dataRef.current = { ...dataRef.current, ...patch };
    setData(dataRef.current);
  }, [setData]);

  const push = useCallback((m: Omit<Message, 'id'>) => {
    const message = { ...m, id: uid() };
    messagesRef.current = [...messagesRef.current, message].slice(-60);
    setMessages(messagesRef.current);
    return message.id;
  }, [setMessages]);

  const update = useCallback((id: string, patch: Partial<Message>) => {
    messagesRef.current = messagesRef.current.map((m) => (m.id === id ? { ...m, ...patch } : m));
    setMessages(messagesRef.current);
  }, [setMessages]);

  const notice = useCallback((text: string) => { push({ role: 'notice', text }); }, [push]);
  const speaker = useSpeaker(settings, notice);

  const stopAll = useCallback(() => {
    running.current?.abort();
    running.current = null;
    speaker.stop();
    setBusy(false);
    // Drop a reply that was cancelled before any text arrived.
    messagesRef.current = messagesRef.current.filter((m) => m.text);
    setMessages(messagesRef.current);
  }, [speaker.stop, setMessages]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    stopAll();
    if (/^(stop|cancel|quiet|be quiet)$/i.test(text)) return;
    if (/^(clear|clear chat|cls)$/i.test(text)) {
      messagesRef.current = [];
      return setMessages([]);
    }

    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setView('chat');
    push({ role: 'user', text });
    const history = messagesRef.current;
    const replyId = push({ role: 'assistant', text: '' });
    const links: NonNullable<Message['links']> = [];
    const addLink = (label: string, url: string) => {
      links.push({ label, url });
      update(replyId, { links: [...links] });
    };
    const tools: ToolContext = {
      get: () => dataRef.current,
      set: (patch) => { controller.signal.throwIfAborted(); set(patch); },
      link: addLink,
      search: (q) => searchWeb(settings, q, controller.signal, addLink),
      tainted: false,
    };

    try {
      const reply = settings.geminiKey.trim()
        ? await converse(settings, history, tools, controller.signal, (t) => update(replyId, { text: t }))
        : await offlineReply(text, tools);
      if (controller.signal.aborted) return;
      update(replyId, { text: reply });
      speaker.speak(reply);
    } catch (e) {
      if (controller.signal.aborted) return;
      update(replyId, { role: 'notice', text: (e as Error).message });
    } finally {
      if (running.current === controller) {
        running.current = null;
        setBusy(false);
      }
    }
  }, [settings, stopAll, push, update, set, setMessages, speaker.speak]);

  const mic = useListener(speaker.speaking || busy, send, notice);

  // Clock tick and due timers.
  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const due = dataRef.current.timers.filter((t) => t.endsAt <= time);
      if (!due.length) return;
      set({ timers: dataRef.current.timers.filter((t) => t.endsAt > time) });
      for (const t of due) push({ role: 'assistant', text: `Time's up: ${t.label}.` });
      chime();
      const summary = due.map((t) => t.label).join(', ');
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification('CLEV', { body: `Time's up: ${summary}` }); } catch { /* not supported on this device */ }
      }
      window.setTimeout(() => speaker.speak(`Time's up: ${summary}.`), 1000);
    };
    const t = window.setInterval(tick, 500);
    return () => window.clearInterval(t);
  }, [set, push, speaker.speak]);

  useEffect(() => {
    if (data.timers.length && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }, [data.timers.length]);

  useEffect(() => {
    log.current?.scrollTo({ top: messages.length || mic.interim ? log.current.scrollHeight : 0, behavior: motion ? 'smooth' : 'auto' });
  }, [messages, view, mic.interim]);

  const state: CoreState = speaker.speaking ? 'speaking' : busy ? 'thinking' : mic.listening ? 'listening' : 'idle';

  const toggleMic = () => {
    if (busy || speaker.speaking) return stopAll();
    if (!mic.supported) return notice('This browser has no voice input. Chrome, Edge and Safari support it.');
    if (mic.handsFree) return mic.setHandsFree(false);
    mic.setPush(!mic.push);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showSettings) stopAll();
      if (e.key === '/' && !showSettings && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        composer.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stopAll, showSettings]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
    setInput('');
  };

  const date = new Date(now);
  const hour = date.getHours();
  const greeting = `Good ${hour < 5 ? 'evening' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${userName || 'sir'}.`;
  const status = {
    idle: mic.handsFree ? 'Say “Jarvis…”' : 'Online · tap core to talk',
    listening: mic.handsFree ? 'Waiting for “Jarvis”' : 'Listening',
    thinking: 'Processing',
    speaking: 'Speaking',
  }[state];
  const panelProps = { data, set, now };
  const openTasks = data.tasks.filter((t) => !t.done).length;

  return (
    <div className="hud">
      <header className="topbar">
        <div>
          <h1 className="display text-xl tracking-[0.2em] text-white sm:tracking-[0.45em]">CLEV</h1>
          <p className="muted hidden sm:block">{settings.geminiKey ? 'Neural link ready' : 'Basic mode'}</p>
        </div>
        <div className="text-center">
          <p className="display whitespace-nowrap text-xl text-white sm:text-2xl">{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
          <p className="muted">{date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
        <div className="flex justify-end gap-1 sm:gap-2">
          <button className="btn btn-icon lg:hidden" onClick={() => setView(view === 'chat' ? 'panels' : 'chat')} aria-label={view === 'chat' ? 'Show panels' : 'Show chat'}>
            <Icon name={view === 'chat' ? 'panels' : 'chat'} />
          </button>
          <button className="btn btn-icon" onClick={() => setTheme(nextTheme)} title={`Switch to ${nextTheme} theme`} aria-label={`Switch to ${nextTheme} theme`}>
            <Icon name="theme" /><span className="hidden capitalize sm:inline">{theme}</span>
          </button>
          <button className="btn btn-icon" onClick={() => setShowSettings(true)} aria-label="Settings">
            <Icon name="settings" /><span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      <aside className={`column lg:flex ${view === 'panels' ? 'flex' : 'hidden'}`}>
        <WeatherPanel />
        <TimerPanel {...panelProps} />
        <TaskPanel {...panelProps} />
        <div className="space-y-4 lg:hidden">
          <LinkPanel {...panelProps} />
          <MemoryPanel {...panelProps} />
        </div>
      </aside>

      <main className={`min-h-0 flex-col lg:flex ${view === 'chat' ? 'flex' : 'hidden'}`}>
        <div className={`stage ${messages.length ? 'stage-small' : ''}`}
          onTransitionEnd={() => messages.length && log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' })}>
          <dl className="readouts text-right">
            <Readout label="AI brain" value={settings.geminiKey ? 'Connected' : 'Basic mode'} level={settings.geminiKey ? 1 : 0.3} />
            <Readout label="Voice" value={!settings.speak ? 'Muted' : settings.elevenKey ? 'ElevenLabs' : 'Browser'} level={settings.speak ? 1 : 0} />
            <Readout label="Microphone" value={mic.handsFree ? 'Hands-free' : mic.listening ? 'Listening' : 'Off'} level={mic.handsFree || mic.listening ? 1 : 0} />
          </dl>
          <Core state={state} onClick={toggleMic} />
          <dl className="readouts">
            <Readout label="Tasks done" value={data.tasks.length ? `${data.tasks.length - openTasks} of ${data.tasks.length}` : 'None yet'} level={data.tasks.length ? 1 - openTasks / data.tasks.length : 0} />
            <Readout label="Timers running" value={String(data.timers.length)} level={Math.min(1, data.timers.length / 4)} />
            <Readout label="Facts remembered" value={String(data.memories.length)} level={Math.min(1, data.memories.length / 10)} />
          </dl>
        </div>
        <p className="display text-center text-sm uppercase tracking-[0.35em] text-accent" role="status">{status}</p>

        {messages.length > 0 && (
          <button className="clear" onClick={() => send('clear')}>Clear chat</button>
        )}

        <div ref={log} className="log" aria-live="polite">
          {!messages.length && (
            <div className="m-auto text-center">
              <p className="display text-2xl text-white">{greeting}</p>
              <p className="muted mb-4">How may I help?</p>
              <div className="suggestions">
                {SUGGESTIONS.map(([title, command]) => (
                  <button key={title} className="suggestion" onClick={() => send(command)}>
                    <strong>{title}</strong><span>{command}</span>
                  </button>
                ))}
              </div>
              {!settings.geminiKey && <button className="mt-4 text-sm text-accent underline" onClick={() => setShowSettings(true)}>Add your Gemini key to unlock full intelligence</button>}
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={BUBBLE[m.role]}>
              {m.text || <span className="dots"><i /><i /><i /></span>}
              {m.links?.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="chip">{l.label} ↗</a>)}
            </div>
          ))}
          {mic.interim && <div className="msg msg-user opacity-60">{mic.interim}</div>}
        </div>

        <form onSubmit={submit} className="composer">
          <input ref={composer} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything…" aria-label="Message CLEV" />
          {mic.supported && (
            <button type="button" aria-label="Hands-free" className={`btn btn-icon ${mic.handsFree ? 'btn-primary' : ''}`} aria-pressed={mic.handsFree}
              title="Keep listening and answer when you say Jarvis" onClick={() => { mic.setPush(false); mic.setHandsFree(!mic.handsFree); }}>
              <Icon name="mic" /><span className="hidden sm:inline">Hands-free</span>
            </button>
          )}
          {busy || speaker.speaking
            ? <button type="button" className="btn" onClick={stopAll}>Stop</button>
            : <button type="submit" className="btn btn-primary">Send</button>}
        </form>
      </main>

      <aside className="column hidden lg:flex">
        <LinkPanel {...panelProps} />
        <MemoryPanel {...panelProps} />
      </aside>

      {booting && (
        <Boot settings={settings} firstRun={firstRun} animate={motion} onSave={(patch) => setSettings({ ...settings, ...patch })} onDone={() => {
          try {
            sessionStorage.setItem('CLEV_BOOTED', '1');
            localStorage.setItem('CLEV_READY', 'true');
          } catch { /* storage blocked */ }
          setBooting(false);
        }}
          lines={[
            `AI brain ......... ${settings.geminiKey ? 'connected' : 'basic mode (add a key in Settings)'}`,
            `voice ............ ${settings.speak ? 'on' : 'muted'}`,
            `tasks open ....... ${openTasks}`,
            `timers running ... ${data.timers.length}`,
            `memories loaded .. ${data.memories.length}`,
          ]} />
      )}

      {showSettings && (
        <SettingsDialog settings={settings} onClose={() => setShowSettings(false)}
          onSave={(s) => { setSettings(s); setShowSettings(false); }} />
      )}
    </div>
  );
}
