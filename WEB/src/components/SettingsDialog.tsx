import { FormEvent, useEffect, useRef, useState } from 'react';
import { Settings } from '../lib/store';
import { redirectUri } from '../lib/spotify';

export default function SettingsDialog({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(settings);
  const [reveal, setReveal] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  const field = (key: 'userName' | 'geminiKey' | 'model' | 'elevenKey' | 'voiceId' | 'spotifyClientId' | 'discordWebhook', label: string, secret = false, placeholder = '') => (
    <label className="block space-y-1">
      <span className="muted">{label}</span>
      <input className="field" type={secret && !reveal ? 'password' : 'text'} autoComplete="off" spellCheck={false} placeholder={placeholder}
        value={draft[key] ?? ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  );

  const save = (e: FormEvent) => {
    e.preventDefault();
    onSave({ ...draft, model: draft.model.trim() || 'gemini-3.8-flash' });
  };

  return (
    <dialog ref={dialog} onClose={onClose} className="panel w-[min(30rem,92vw)] text-slate-200 backdrop:bg-black/70">
      <form onSubmit={save} className="space-y-4">
        <header><h2>Settings</h2></header>

        <fieldset>
          <legend>You</legend>
          {field('userName', 'What should CLEV call you?', false, 'your name')}
        </fieldset>

        <fieldset>
          <legend>AI and voice</legend>
          {field('geminiKey', 'Gemini API key', true, 'paste your key')}
          {field('elevenKey', 'ElevenLabs key (optional, for a richer voice)', true, 'optional')}
          <div className="flex items-center justify-between gap-2">
            <a className="muted underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a free Gemini key ↗</a>
            <button type="button" className="muted underline" onClick={() => setReveal(!reveal)}>{reveal ? 'Hide keys' : 'Show keys'}</button>
          </div>
          <details>
            <summary>Advanced</summary>
            <div className="mt-3 space-y-3">
              {field('model', 'Gemini model')}
              {field('voiceId', 'ElevenLabs voice ID')}
            </div>
          </details>
        </fieldset>

        <fieldset>
          <legend>Connections</legend>
          {field('spotifyClientId', 'Spotify Client ID', false, 'from developer.spotify.com')}
          <p className="muted break-all">
            <a className="underline" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">Create a Spotify app ↗</a> and add this Redirect URI: <code className="select-all">{redirectUri()}</code>
          </p>
          {field('discordWebhook', 'Discord channel webhook URL', true, 'https://discord.com/api/webhooks/…')}
          <p className="muted">In Discord: channel settings → Integrations → Webhooks → New Webhook → Copy URL.</p>
        </fieldset>

        <fieldset>
          <legend>Experience</legend>
          <label className="switch">
            Speak replies aloud
            <input type="checkbox" role="switch" checked={draft.speak} onChange={(e) => setDraft({ ...draft, speak: e.target.checked })} />
          </label>
          <label className="switch">
            Animations
            <input type="checkbox" role="switch" checked={draft.motion ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches}
              onChange={(e) => setDraft({ ...draft, motion: e.target.checked })} />
          </label>
        </fieldset>

        <p className="muted">Keys are saved only in this browser.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary">Save</button>
        </div>
      </form>
    </dialog>
  );
}
