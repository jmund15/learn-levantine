import { useEffect, useState } from "react";
import manifest from "./audio_manifest.json";

let current = null; // { audio?: HTMLAudioElement, resolve }
let playingText = null;
let sequencing = false;
let seqToken = 0;
const subs = new Set();

function emit() {
  for (const f of subs) f({ playingText, sequencing });
}
function setPlaying(text) {
  playingText = text;
  emit();
}

export function hasAudio(ar) {
  return Boolean(manifest[ar?.trim()]);
}

/** Every MP3 URL the app can play (for offline download). */
export function allAudioUrls() {
  const base = import.meta.env.BASE_URL;
  return Object.values(manifest).flatMap((e) => [`${base}audio/${e.normal}`, `${base}audio/${e.slow}`]);
}

function stopClip() {
  if (current) {
    current.audio?.pause();
    const r = current.resolve;
    current = null;
    r(false);
  }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (playingText !== null) setPlaying(null);
}

function speak(text, slow, resolve) {
  if (!window.speechSynthesis || !text) return resolve(false);
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ar";
  u.rate = slow ? 0.55 : 0.85;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("ar"));
  if (voice) u.voice = voice;
  u.onend = u.onerror = () => resolve(true);
  window.speechSynthesis.speak(u);
}

/** Play one clip. Resolves true when it finishes, false if interrupted or it failed. */
function playClip(ar, slow = false) {
  const text = ar?.trim();
  stopClip();
  return new Promise((resolve) => {
    const entry = manifest[text];
    const me = { resolve };
    current = me;
    const finish = (ok) => {
      if (current !== me) return;
      current = null;
      setPlaying(null);
      resolve(ok);
    };
    setPlaying(text);
    let fellBack = false;
    const fallback = () => {
      if (fellBack || current !== me) return;
      fellBack = true;
      speak(text, slow, finish);
    };
    if (!entry) {
      fallback();
      return;
    }
    const audio = new Audio(`${import.meta.env.BASE_URL}audio/${slow ? entry.slow : entry.normal}`);
    me.audio = audio;
    audio.onended = () => finish(true);
    audio.onerror = fallback;
    audio.play().catch((err) => {
      // AbortError: a newer clip interrupted this one. NotAllowedError: autoplay blocked.
      if (err?.name === "NotSupportedError") fallback();
      else if (!fellBack) finish(false);
    });
  });
}

/** Play the MP3 for an Arabic string (normal or slow); falls back to the browser voice. Cancels play-all. */
export function play(ar, slow = false) {
  cancelSequence();
  return playClip(ar, slow);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function cancelSequence() {
  seqToken++;
  if (sequencing) {
    sequencing = false;
    emit();
  }
}

/** Play a list of Arabic strings one after another. Stops if anything else plays. */
export async function playSequence(texts, { gap = 900, slow = false } = {}) {
  cancelSequence();
  const my = seqToken;
  sequencing = true;
  emit();
  for (const t of texts) {
    if (my !== seqToken) return;
    await playClip(t, slow);
    if (my !== seqToken) return;
    await wait(gap);
  }
  if (my === seqToken) {
    sequencing = false;
    emit();
  }
}

export function stopAll() {
  cancelSequence();
  stopClip();
}

/** React hook: { playingText, sequencing } */
export function usePlayer() {
  const [state, setState] = useState({ playingText, sequencing });
  useEffect(() => {
    subs.add(setState);
    return () => subs.delete(setState);
  }, []);
  return state;
}
