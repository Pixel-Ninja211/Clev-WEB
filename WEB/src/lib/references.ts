import { fromBinary, toBytes } from './binary';

export interface Secret {
  reply: string;
  theme?: 'studio' | 'matrix' | 'night';
  decode?: boolean;
}

/** Hidden commands. They run on the device, with or without an API key. */
export function secret(input: string): Secret | null {
  const t = input.trim().replace(/[.?!]+$/, '');
  let m: RegExpExecArray | null;
  if (/^(decode|decode the signal|follow the white rabbit)$/i.test(t)) return { reply: 'Signal intercepted.', decode: true };
  if (/^(red pill|take the red pill|enter the matrix|matrix)$/i.test(t)) return { reply: 'You took the red pill. Say “blue pill” to go back.', theme: 'matrix' };
  if (/^(blue pill|take the blue pill)$/i.test(t)) return { reply: 'The story ends. You wake up and believe whatever you want to believe.', theme: 'studio' };
  if (/^(night city|take me to night city)$/i.test(t)) return { reply: 'Welcome to Night City. Watch your back, choom.', theme: 'night' };
  if ((m = /^(?:encode|to binary)\s+(.{1,200})$/i.exec(input.trim()))) return { reply: toBytes(m[1]).join(' ') };
  if ((m = /^(?:decode\s+)?([01][01\s]{7,})$/i.exec(t))) {
    const text = fromBinary(m[1]);
    return { reply: text === null ? 'That signal is corrupted. Binary needs to come in groups of 8.' : `Decoded: ${text}` };
  }
  return null;
}
