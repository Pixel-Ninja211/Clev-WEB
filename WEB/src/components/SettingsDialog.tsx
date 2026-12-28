import { FormEvent, useEffect, useRef, useState } from 'react';
import { Settings } from '../lib/store';

export default function SettingsDialog({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(settings);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  const field = (key: 'userName' | 'geminiKey' | 'model' | 'elevenKey' | 'voiceId', label: string, secret = false, placeholder = '') => (
    <label className="block space-y-1">
      <span className="muted">{label}</span>
      <input className="field" type={secret ? 'password' : 'text'} autoComplete="off" spellCheck={false} placeholder={placeholder}
        value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  );

  const save = (e: FormEvent) => {
    e.preventDefault();
    onSave({ ...draft, model: draft.model.trim() || 'gemini-3.8-flash' });
  };

  return (
    <dialog ref={dialog} onClose={onClose} className="panel w-[min(30rem,92vw)] text-slate-200 backdrop:bg-black/70">
      <form onSubmit={save} className="space-y-3">
        <header><h2>Settings</h2></header>
        {field('userName', 'What should CLEV call you?', false, 'your name')}
        {field('geminiKey', 'Gemini API key', true)}
        <p className="muted"><a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a free key</a>. Keys are saved only in this browser.</p>
        {field('model', 'Gemini model')}
        {field('elevenKey', 'ElevenLabs key (optional, for a richer voice)', true)}
        {field('voiceId', 'ElevenLabs voice ID')}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={draft.speak} onChange={(e) => setDraft({ ...draft, speak: e.target.checked })} />
          Speak replies aloud
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={draft.motion ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches}
            onChange={(e) => setDraft({ ...draft, motion: e.target.checked })} />
          Animations
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary">Save</button>
        </div>
      </form>
    </dialog>
  );
}
