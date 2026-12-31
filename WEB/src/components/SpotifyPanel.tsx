import { useCallback, useEffect, useState } from 'react';
import * as spotify from '../lib/spotify';
import { Panel } from './Panels';

export default function SpotifyPanel({ clientId, refresh, onSetup }: { clientId: string; refresh: unknown; onSetup: () => void }) {
  const [connected, setConnected] = useState(spotify.isConnected);
  const [track, setTrack] = useState<spotify.Track | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setConnected(spotify.isConnected());
    if (!spotify.isConnected() || document.hidden) return;
    try { setTrack(await spotify.nowPlaying()); setError(''); }
    catch (e) { setError((e as Error).message); setConnected(spotify.isConnected()); }
  }, []);

  useEffect(() => {
    load();
    const soon = window.setTimeout(load, 1200); // after a command, Spotify takes a moment to update
    const timer = window.setInterval(load, 10_000);
    return () => { window.clearTimeout(soon); window.clearInterval(timer); };
  }, [load, refresh]);

  const control = (action: () => Promise<unknown>) => async () => {
    try { await action(); setError(''); window.setTimeout(load, 700); }
    catch (e) { setError((e as Error).message); }
  };

  return (
    <Panel title="Spotify" aside={connected && <button className="muted" onClick={() => { spotify.disconnect(); setConnected(false); setTrack(null); }}>Disconnect</button>}>
      {!connected ? (
        <button className="btn w-full" onClick={() => (clientId ? spotify.connect(clientId) : onSetup())}>
          {clientId ? 'Connect Spotify' : 'Set up Spotify'}
        </button>
      ) : (
        <>
          <div className="flex items-center gap-3">
            {track?.art && <img src={track.art} alt="" className="h-11 w-11 rounded-md" />}
            <div className="min-w-0">
              {track ? (
                <>
                  <a href={track.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium">{track.title}</a>
                  <p className="muted truncate">{track.artist}</p>
                </>
              ) : <p className="muted">Nothing playing.</p>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button className="btn" onClick={control(spotify.previous)} aria-label="Previous track">⏮</button>
            <button className="btn" onClick={control(track?.playing ? spotify.pause : () => spotify.play())} aria-label={track?.playing ? 'Pause' : 'Play'}>{track?.playing ? '⏸' : '▶'}</button>
            <button className="btn" onClick={control(spotify.next)} aria-label="Next track">⏭</button>
          </div>
        </>
      )}
      {error && <p className="muted">{error}</p>}
    </Panel>
  );
}
