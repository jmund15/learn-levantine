import manifest from "./audio_manifest.json";

let current = null;

export function hasAudio(ar) {
  return Boolean(manifest[ar?.trim()]);
}

function stop() {
  if (current) {
    current.pause();
    current = null;
  }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

function speak(text, slow) {
  if (!window.speechSynthesis || !text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ar";
  u.rate = slow ? 0.55 : 0.85;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("ar"));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

/** Play the MP3 for an Arabic string (normal or slow); fall back to the browser voice. */
export function play(ar, slow = false) {
  const text = ar?.trim();
  const entry = manifest[text];
  stop();
  if (!entry) {
    speak(text, slow);
    return;
  }
  const audio = new Audio(`${import.meta.env.BASE_URL}audio/${slow ? entry.slow : entry.normal}`);
  current = audio;
  audio.play().catch((err) => {
    // AbortError: a newer play() interrupted this one. NotAllowedError: autoplay blocked.
    if (err?.name === "NotSupportedError" && current === audio) speak(text, slow);
  });
}
