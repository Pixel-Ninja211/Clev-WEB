/** Spotify with the PKCE sign-in flow: no client secret, so it is safe in a static site. */
const KEY = 'CLEV_SPOTIFY';
const PENDING = 'CLEV_SPOTIFY_PENDING';
const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';

interface Token { access: string; refresh: string; expires: number; clientId: string }
export interface Track { title: string; artist: string; art?: string; playing: boolean; url?: string }

export const redirectUri = () => window.location.origin + window.location.pathname;

const read = (): Token | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
};
export const isConnected = () => !!read();
export const disconnect = () => localStorage.removeItem(KEY);

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function connect(clientId: string) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(64)));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state, clientId }));
  window.location.assign(`https://accounts.spotify.com/authorize?${new URLSearchParams({
    response_type: 'code', client_id: clientId, scope: SCOPES, redirect_uri: redirectUri(),
    state, code_challenge_method: 'S256', code_challenge: challenge,
  })}`);
}

async function requestToken(clientId: string, params: Record<string, string>, oldRefresh = '') {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, ...params }),
  });
  if (!res.ok) {
    if (res.status === 400) disconnect();
    throw new Error('Spotify sign-in failed. Connect it again.');
  }
  const data = await res.json();
  const token: Token = { access: data.access_token, refresh: data.refresh_token ?? oldRefresh, expires: Date.now() + (data.expires_in - 60) * 1000, clientId };
  localStorage.setItem(KEY, JSON.stringify(token));
  return token;
}

let finishing: Promise<string | null> | undefined;

/** Completes sign-in after Spotify redirects back. Resolves to a message to show, if any. */
export function finishLogin(): Promise<string | null> {
  return (finishing ??= (async () => {
    const query = new URLSearchParams(window.location.search);
    const pending = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null');
    if (!pending || query.get('state') !== pending.state) return null;
    sessionStorage.removeItem(PENDING);
    window.history.replaceState(null, '', redirectUri());
    const code = query.get('code');
    if (!code) return 'Spotify connection was cancelled.';
    await requestToken(pending.clientId, { grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: pending.verifier });
    return 'Spotify connected.';
  })().catch((e: Error) => e.message));
}

async function api(path: string, method = 'GET', body?: unknown): Promise<any> {
  let token = read();
  if (!token) throw new Error('Spotify is not connected. Use the Connect button in the Spotify panel.');
  if (Date.now() > token.expires) token = await requestToken(token.clientId, { grant_type: 'refresh_token', refresh_token: token.refresh }, token.refresh);
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token.access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(
      res.status === 404 ? 'No active Spotify device. Open Spotify on your phone or PC, play anything once, then try again.'
      : res.status === 403 ? 'Spotify refused. Playback control needs Premium, and your account must be allowed in your Spotify app settings.'
      : res.status === 429 ? 'Spotify is rate limiting. Try again shortly.'
      : `Spotify error ${res.status}.`,
    );
  }
  const text = await res.text();
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

export async function nowPlaying(): Promise<Track | null> {
  const data = await api('/me/player/currently-playing');
  const item = data?.item;
  if (!item) return null;
  return {
    title: item.name,
    artist: item.artists?.map((a: { name: string }) => a.name).join(', ') ?? item.show?.name ?? '',
    art: item.album?.images?.at(-1)?.url,
    playing: data.is_playing,
    url: item.external_urls?.spotify,
  };
}

/** With a query, plays the best matching track. Without one, resumes. */
export async function play(query?: string): Promise<string> {
  if (!query?.trim()) {
    await api('/me/player/play', 'PUT');
    return 'Resumed';
  }
  const found = await api(`/search?${new URLSearchParams({ q: query.trim(), type: 'track', limit: '1' })}`);
  const track = found?.tracks?.items?.[0];
  if (!track) throw new Error(`Nothing on Spotify matches "${query}".`);
  await api('/me/player/play', 'PUT', { uris: [track.uri] });
  return `${track.name} by ${track.artists[0]?.name}`;
}

export const pause = () => api('/me/player/pause', 'PUT');
export const next = () => api('/me/player/next', 'POST');
export const previous = () => api('/me/player/previous', 'POST');
