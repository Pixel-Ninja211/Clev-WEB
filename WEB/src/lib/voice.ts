import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings } from './store';

// ---------- Speaking ----------
export function useSpeaker(settings: Settings, onProblem: (msg: string) => void) {
  const [speaking, setSpeaking] = useState(false);
  const turn = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const abort = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    turn.current++;
    abort.current?.abort();
    audio.current?.pause();
    audio.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  const browserSpeak = useCallback((text: string, mine: number) => {
    const synth = window.speechSynthesis;
    if (!synth) return setSpeaking(false);
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => /google uk english male|daniel|arthur|ryan/i.test(v.name)) ??
      voices.find((v) => v.lang === 'en-GB') ??
      voices.find((v) => v.lang.startsWith('en'));
    // Short chunks: some browsers silently cut off long utterances.
    const chunks = text.match(/[^.!?]+[.!?]*/g) ?? [text];
    setSpeaking(true);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk.trim());
      if (voice) u.voice = voice;
      u.rate = 1.03;
      u.pitch = 0.95;
      const finish = () => { if (mine === turn.current && i === chunks.length - 1) setSpeaking(false); };
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
    });
  }, []);

  const speak = useCallback(async (raw: string) => {
    stop();
    const text = raw.replace(/https?:\/\/\S+/g, 'link').replace(/[*_#`>]/g, '').trim();
    if (!settings.speak || !text) return;
    const mine = turn.current;
    if (!settings.elevenKey.trim()) return browserSpeak(text, mine);

    setSpeaking(true);
    try {
      abort.current = new AbortController();
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}/stream?output_format=mp3_44100_128`, {
        method: 'POST',
        signal: abort.current.signal,
        headers: { 'Content-Type': 'application/json', 'xi-api-key': settings.elevenKey.trim() },
        body: JSON.stringify({ text, model_id: 'eleven_turbo_v2_5' }),
      });
      if (!res.ok) throw new Error(`ElevenLabs error ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      if (mine !== turn.current) return URL.revokeObjectURL(url);
      const player = new Audio(url);
      audio.current = player;
      player.onended = () => { URL.revokeObjectURL(url); if (mine === turn.current) setSpeaking(false); };
      await player.play();
    } catch (e) {
      if (mine !== turn.current) return;
      onProblem(`${(e as Error).message}. Using the browser voice instead.`);
      browserSpeak(text, mine);
    }
  }, [settings, stop, browserSpeak, onProblem]);

  useEffect(() => stop, [stop]);
  return { speak, stop, speaking };
}

// ---------- Listening ----------
const Recognition: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
const WAKE = /\b(?:hey |ok |okay )?(?:jarvis|clev|cleve|clef)\b[,.!?]?\s*/i;

/**
 * push: one utterance, sent as-is. handsFree: listens continuously, only acting on speech
 * that follows the wake word. Pauses while the assistant talks so it doesn't hear itself.
 */
export function useListener(paused: boolean, onCommand: (text: string) => void, onProblem: (msg: string) => void) {
  const [handsFree, setHandsFree] = useState(false);
  const [push, setPush] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const armedUntil = useRef(0);
  const handlers = useRef({ onCommand, onProblem });
  handlers.current = { onCommand, onProblem };

  const wanted = (push || handsFree) && !paused;

  useEffect(() => {
    if (!wanted || !Recognition) return;
    let alive = true;
    let retry = 0;
    const rec = new Recognition();
    rec.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
    rec.interimResults = true;
    rec.continuous = handsFree && !push;

    rec.onstart = () => setListening(true);
    rec.onresult = (e: any) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said: string = e.results[i][0].transcript.trim();
        if (!e.results[i].isFinal) { partial += said; continue; }
        if (push) { setPush(false); handlers.current.onCommand(said); continue; }
        const wake = WAKE.exec(said);
        const command = wake ? said.slice(wake.index + wake[0].length).trim() : Date.now() < armedUntil.current ? said : null;
        if (command) { armedUntil.current = 0; handlers.current.onCommand(command); }
        else if (wake) { armedUntil.current = Date.now() + 8000; partial = 'Yes? Go ahead…'; }
      }
      setInterim(partial);
    };
    rec.onerror = (e: any) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      alive = false;
      setPush(false);
      setHandsFree(false);
      handlers.current.onProblem(e.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in your browser and try again.' : `Voice input failed (${e.error}).`);
    };
    rec.onend = () => {
      setListening(false);
      if (push) setPush(false);
      else if (alive) retry = window.setTimeout(() => { try { rec.start(); } catch { /* already running */ } }, 300);
    };
    try { rec.start(); } catch { /* already running */ }

    return () => {
      alive = false;
      window.clearTimeout(retry);
      rec.onresult = rec.onerror = rec.onend = null;
      rec.abort();
      setListening(false);
      setInterim('');
    };
  }, [wanted, handsFree, push]);

  return { supported: !!Recognition, listening, interim, handsFree, setHandsFree, push, setPush };
}
