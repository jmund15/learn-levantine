import manifest from "./audio_manifest.json";

let current = null;

export function hasAudio(ar) {
  return Boolean(manifest[ar?.trim()]);
}

export function play(ar, slow = false) {
  const entry = manifest[ar?.trim()];
  if (current) current.pause();
  if (entry) {
    current = new Audio(`${import.meta.env.BASE_URL}audio/${slow ? entry.slow : entry.normal}`);
    current.play();
    return;
  }
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(ar);
  u.lang = "ar";
  u.rate = slow ? 0.55 : 0.85;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("ar"));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}
