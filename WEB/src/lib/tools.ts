import { calculate } from './calc';
import { sendDiscord } from './discord';
import * as spotify from './spotify';
import { Data, uid } from './store';
import { getWeather } from './weather';

export interface ToolContext {
  /** Always returns the latest data, so several tool calls in one turn stack correctly. */
  get: () => Data;
  set: (patch: Partial<Data>) => void;
  link: (label: string, url: string) => void;
  search: (query: string) => Promise<string>;
  discordWebhook: string;
  /** Set once web content has entered the turn; pages are then offered as buttons, not auto-opened. */
  tainted: boolean;
}

const str = (description: string) => ({ type: 'string', description });
const fn = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []) => ({
  name,
  description,
  ...(Object.keys(properties).length ? { parameters: { type: 'object', properties, required } } : {}),
});

export const DECLARATIONS = [
  fn('set_timer', 'Start a countdown timer or a reminder.', { seconds: { type: 'number', description: 'Duration in seconds' }, label: str('What it is for') }, ['seconds']),
  fn('cancel_timer', 'Cancel a running timer by its label or id.', { which: str('Label or id') }, ['which']),
  fn('add_task', 'Add an item to the to-do list.', { text: str('The task') }, ['text']),
  fn('complete_task', 'Mark a to-do item done.', { which: str('Words from the task, or its id') }, ['which']),
  fn('remove_task', 'Delete a to-do item.', { which: str('Words from the task, or its id') }, ['which']),
  fn('list_items', 'Read the current tasks, timers, memories and quick links.'),
  fn('remember', 'Store a lasting fact about the user. Only when they ask you to remember it.', { fact: str('The fact') }, ['fact']),
  fn('forget', 'Delete a stored fact.', { which: str('Words from the fact') }, ['which']),
  fn('open_website', 'Open a web page for the user.', { url: str('Full https URL'), label: str('Short name') }, ['url']),
  fn('add_quick_link', 'Pin a site to the quick links.', { name: str('Short name'), url: str('Full https URL') }, ['name', 'url']),
  fn('get_weather', "Current weather and today's forecast.", { city: str('City name. Leave empty for the device location.') }),
  fn('calculate', 'Evaluate arithmetic exactly.', { expression: str('e.g. (12.5*4)/3') }, ['expression']),
  fn('spotify_play', "Play music on the user's Spotify. With no query, resume.", { query: str('Song and artist') }),
  fn('spotify_control', 'Pause, skip or go back on Spotify.', { action: str('pause, next or previous') }, ['action']),
  fn('spotify_now_playing', 'What is playing on Spotify right now.'),
  fn('discord_send', 'Post a message to the user\'s Discord channel. Only when the user asks to send one. They confirm it first.', { message: str('Exact message text') }, ['message']),
  fn('web_lookup', 'Search the web for current or uncertain facts: news, prices, scores, recent events.', { query: str('Search query') }, ['query']),
];

export function safeUrl(raw: string): string {
  const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Only web links can be opened');
  return url.href;
}

/** Match by id, then by text. Refuses to guess between several matches. */
function findOne<T>(items: T[], which: string, id: (t: T) => string, text: (t: T) => string): T {
  const q = which.trim().toLowerCase();
  const exact = items.filter((t) => id(t) === q || text(t).toLowerCase() === q);
  const hits = exact.length ? exact : q ? items.filter((t) => text(t).toLowerCase().includes(q)) : [];
  if (hits.length === 1) return hits[0];
  throw new Error(hits.length ? `Several match "${which}": ${hits.map(text).join('; ')}` : `Nothing matches "${which}"`);
}

export async function runTool(name: string, args: Record<string, any>, ctx: ToolContext): Promise<Record<string, unknown>> {
  const data = ctx.get();
  const text = (key: string) => {
    const v = String(args[key] ?? '').trim();
    if (!v) throw new Error(`Missing ${key}`);
    return v;
  };

  switch (name) {
    case 'set_timer': {
      const seconds = Number(args.seconds);
      if (!(seconds > 0 && seconds <= 7 * 86400)) throw new Error('Duration must be between 1 second and 7 days');
      const label = String(args.label || 'Timer');
      ctx.set({ timers: [...data.timers, { id: uid(), label, endsAt: Date.now() + seconds * 1000 }] });
      return { started: label, seconds, note: 'Only rings while this page is open.' };
    }
    case 'cancel_timer': {
      const t = findOne(data.timers, text('which'), (x) => x.id, (x) => x.label);
      ctx.set({ timers: data.timers.filter((x) => x.id !== t.id) });
      return { cancelled: t.label };
    }
    case 'add_task':
      ctx.set({ tasks: [...data.tasks, { id: uid(), text: text('text'), done: false }] });
      return { added: text('text') };
    case 'complete_task':
    case 'remove_task': {
      const t = findOne(data.tasks, text('which'), (x) => x.id, (x) => x.text);
      ctx.set({
        tasks: name === 'remove_task' ? data.tasks.filter((x) => x.id !== t.id) : data.tasks.map((x) => (x.id === t.id ? { ...x, done: true } : x)),
      });
      return { [name === 'remove_task' ? 'removed' : 'completed']: t.text };
    }
    case 'list_items':
      return {
        tasks: data.tasks.map(({ text: t, done }) => ({ text: t, done })),
        timers: data.timers.map((t) => ({ label: t.label, secondsLeft: Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)) })),
        memories: data.memories,
        quickLinks: data.links.map((l) => l.name),
      };
    case 'remember':
      ctx.set({ memories: [...data.memories, text('fact')] });
      return { remembered: text('fact') };
    case 'forget': {
      const m = findOne(data.memories, text('which'), (x) => x, (x) => x);
      ctx.set({ memories: data.memories.filter((x) => x !== m) });
      return { forgot: m };
    }
    case 'open_website': {
      const url = safeUrl(text('url'));
      ctx.link(String(args.label || new URL(url).hostname), url);
      const win = ctx.tainted ? null : window.open(url, '_blank');
      if (win) win.opener = null;
      return { opened: !!win, note: win ? 'Opened in a new tab.' : 'A button to open it is shown in the chat.' };
    }
    case 'add_quick_link': {
      const link = { id: uid(), name: text('name'), url: safeUrl(text('url')) };
      ctx.set({ links: [...data.links, link] });
      return { pinned: link.name };
    }
    case 'get_weather':
      return { ...(await getWeather(args.city || localStorage.getItem('CLEV_CITY') || undefined)), units: 'celsius, km/h' };
    case 'calculate':
      return { result: calculate(text('expression')) };
    case 'spotify_play':
      return { playing: await spotify.play(args.query) };
    case 'spotify_control': {
      const action = text('action') as 'pause' | 'next' | 'previous';
      if (!['pause', 'next', 'previous'].includes(action)) throw new Error('Unknown action');
      await spotify[action]();
      return { done: action };
    }
    case 'spotify_now_playing':
      ctx.tainted = true; // track names are written by strangers
      return { track: await spotify.nowPlaying() };
    case 'discord_send':
      if (ctx.tainted) throw new Error('Not sent: ask the user to request the message separately after a web or Spotify lookup.');
      await sendDiscord(ctx.discordWebhook, text('message'));
      return { sent: true };
    case 'web_lookup':
      ctx.tainted = true;
      return { findings: await ctx.search(text('query')) };
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}
