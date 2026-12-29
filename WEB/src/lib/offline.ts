import { runTool, ToolContext } from './tools';

const SITES: Record<string, string> = {
  youtube: 'https://youtube.com', github: 'https://github.com', spotify: 'https://open.spotify.com',
  reddit: 'https://reddit.com', google: 'https://google.com', gmail: 'https://mail.google.com',
};

const UNITS = { s: 1, m: 60, h: 3600 } as const;

/** Basic commands that work with no API key. */
export async function offlineReply(input: string, ctx: ToolContext): Promise<string> {
  const t = input.trim().replace(/[.?!]+$/, '');
  let m: RegExpExecArray | null;

  if ((m = /(?:timer|remind me).*?(\d+(?:\.\d+)?)\s*(s|m|h)[a-z]*(?:\s+(?:to|for)\s+(.+))?$/i.exec(t))) {
    const seconds = Number(m[1]) * UNITS[m[2].toLowerCase() as keyof typeof UNITS];
    await runTool('set_timer', { seconds, label: m[3] }, ctx);
    return `Timer set for ${m[1]} ${{ s: 'seconds', m: 'minutes', h: 'hours' }[m[2].toLowerCase() as keyof typeof UNITS]}.`;
  }
  if ((m = /^(?:add task|todo|add)\s+(.+?)(?:\s+to (?:my )?(?:list|tasks))?$/i.exec(t))) {
    await runTool('add_task', { text: m[1] }, ctx);
    return `Added "${m[1]}" to your tasks.`;
  }
  if ((m = /^remember (?:that )?(.+)$/i.exec(t))) {
    await runTool('remember', { fact: m[1] }, ctx);
    return 'Committed to memory.';
  }
  if ((m = /^(?:send|post) (.+?) (?:to|on) discord$/i.exec(t) ?? /^discord[:,]? (.+)$/i.exec(t))) {
    await runTool('discord_send', { message: m[1] }, ctx);
    return 'Sent to Discord.';
  }
  if (/^(pause|skip|next|previous)(?: (?:song|track|music|spotify))?$/i.test(t)) {
    const word = t.split(' ')[0].toLowerCase();
    await runTool('spotify_control', { action: word === 'skip' ? 'next' : word }, ctx);
    return word === 'pause' ? 'Paused.' : 'Done.';
  }
  if ((m = /^(?:play|resume)(?: (.+?))?(?: on spotify)?$/i.exec(t))) {
    const query = m[1] && !/^(music|spotify|song)$/i.test(m[1]) ? m[1] : undefined;
    const r = (await runTool('spotify_play', { query }, ctx)) as any;
    return query ? `Playing ${r.playing}.` : 'Resuming.';
  }
  if ((m = /^open (.+)$/i.exec(t))) {
    const name = m[1].toLowerCase();
    const url = ctx.get().links.find((l) => l.name.toLowerCase() === name)?.url ?? SITES[name] ?? (name.includes('.') && !name.includes(' ') ? name : null);
    if (!url) return `I don't have an address for ${m[1]}.`;
    await runTool('open_website', { url, label: m[1] }, ctx);
    return `Here is ${m[1]}.`;
  }
  if (/\bweather\b/i.test(t)) {
    const city = /\b(?:in|for)\s+(?!today|tonight|tomorrow|now)(.+)$/i.exec(t)?.[1];
    const w = (await runTool('get_weather', { city }, ctx)) as any;
    return `${w.place}: ${w.temperature} degrees and ${w.condition.toLowerCase()}, high of ${w.high}, low of ${w.low}.`;
  }
  if (/\btime\b/i.test(t)) return `It is ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
  if (/\b(date|day)\b/i.test(t)) return `Today is ${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}.`;
  if (/^[\d\s+\-*/%^().×÷]+$/.test(t)) {
    const r = (await runTool('calculate', { expression: t }, ctx)) as any;
    return `That comes to ${r.result}.`;
  }
  return 'My full intelligence is offline. Add a free Gemini API key in Settings. Until then I can handle timers, tasks, weather, sums, the time and opening sites.';
}
