import { useEffect, useRef, useState } from "react";
import { play, usePlayer } from "./audio.js";
import { grammarById } from "./data.js";
import { phonetic } from "./phonetic.js";
import { useAudioFlags, useFavorites, useLearned, useSettings } from "./store.js";

/** Normal + slow play buttons for one Arabic string. Lights up while that string is playing. */
export function AudioButtons({ ar, small, stack }) {
  const { playingText } = usePlayer();
  if (!ar) return null;
  const active = playingText === ar.trim();
  const cls = (small ? "audio-btn small" : "audio-btn") + (active ? " playing" : "");
  return (
    <span className={"audio-pair" + (stack ? " stack" : "")}>
      <button
        type="button"
        className={cls}
        aria-label="Play"
        title="Play"
        data-testid="play"
        onClick={(e) => {
          e.stopPropagation();
          play(ar);
        }}
      >
        🔊
      </button>
      <button
        type="button"
        className={cls + " slow"}
        aria-label="Play slowly"
        title="Play slowly"
        onClick={(e) => {
          e.stopPropagation();
          play(ar, true);
        }}
      >
        🐢
      </button>
    </span>
  );
}

export function Arabic({ children }) {
  const [settings] = useSettings();
  if (!settings.showArabic || !children) return null;
  return (
    <span className="arabic" dir="rtl" lang="ar">
      {children}
    </span>
  );
}

/** "Sounds like" spelling (MAR-ha-ba), stressed syllable in bold capitals. Hidden by the setting. */
export function Phonetic({ translit, inline }) {
  const [settings] = useSettings();
  const text = settings.showPhonetic ? phonetic(translit) : null;
  if (!text) return null;
  const Tag = inline ? "span" : "div";
  return (
    <Tag className="phon" title="Sounds like (stressed syllable in capitals)" data-testid="phonetic">
      {text.split(/('?[A-Z][A-Z']*)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}
    </Tag>
  );
}

/** English meaning; blurred until tapped when "hide meanings" is on. */
export function Meaning({ children, className = "en" }) {
  const [settings] = useSettings();
  const [shown, setShown] = useState(false);
  if (!settings.hideEnglish || shown) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      className={className + " hidden-meaning"}
      title="Tap to reveal the meaning"
      onClick={(e) => {
        e.stopPropagation();
        setShown(true);
      }}
    >
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">Reveal meaning</span>
    </button>
  );
}

/** Compact line: audio, transliteration, Arabic, meaning. Used for examples, replies and alt forms. */
export function Line({ translit, ar, en, label, contrast }) {
  return (
    <div className={"line" + (contrast ? " contrast" : "")}>
      <AudioButtons ar={ar} small />
      <div className="line-text">
        {label && <span className="tag">{label}</span>}
        <span className="translit">{translit}</span> <Arabic>{ar}</Arabic>
        <Phonetic translit={translit} />
        {en && <Meaning>{en}</Meaning>}
      </div>
    </div>
  );
}

export function FavButton({ itemKey }) {
  const { isFav, toggle } = useFavorites();
  const on = isFav(itemKey);
  return (
    <button
      type="button"
      className={"fav-btn" + (on ? " on" : "")}
      aria-label={on ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={on}
      title={on ? "Remove from favorites" : "Add to favorites"}
      onClick={(e) => {
        e.stopPropagation();
        toggle(itemKey);
      }}
    >
      {on ? "★" : "☆"}
    </button>
  );
}

/** Record yourself, then compare your take with the native audio. */
export function Recorder({ ar }) {
  const [state, setState] = useState("idle"); // idle | recording | done | error
  const [url, setUrl] = useState(null);
  const rec = useRef(null);
  const timer = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (rec.current?.state === "recording") rec.current.stop();
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );

  if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return null;

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const mr = new MediaRecorder(stream);
      rec.current = mr;
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        setState("done");
      };
      mr.start();
      setState("recording");
      timer.current = setTimeout(() => mr.state === "recording" && mr.stop(), 8000);
    } catch {
      setState("error");
    }
  };
  const stop = () => {
    clearTimeout(timer.current);
    if (rec.current?.state === "recording") rec.current.stop();
  };
  const playMine = () => {
    if (!url) return;
    const a = new Audio(url);
    a.play().catch(() => {});
  };

  return (
    <div className="recorder" onClick={(e) => e.stopPropagation()}>
      {state === "recording" ? (
        <button type="button" className="btn small rec-on" onClick={stop} data-testid="rec-stop">
          ⏹ Stop
        </button>
      ) : (
        <button type="button" className="btn small" onClick={start} data-testid="rec-start">
          🎙️ {state === "done" ? "Record again" : "Record yourself"}
        </button>
      )}
      {state === "done" && (
        <>
          <button type="button" className="btn small" onClick={playMine} data-testid="rec-play">
            ▶ You
          </button>
          <button type="button" className="btn small" onClick={() => play(ar)}>
            🔊 Native
          </button>
        </>
      )}
      {state === "error" && <span className="muted small-text">Microphone not available.</span>}
    </div>
  );
}

/** A full phrase: primary transliteration, Arabic, English, and expandable details. */
export function PhraseCard({ item, showCategory }) {
  const [open, setOpen] = useState(false);
  const { playingText, sequencing } = usePlayer();
  const { isLearned, mark } = useLearned();
  const ref = useRef(null);
  const learned = isLearned(item.key);
  const active = playingText === item.ar.trim() || item.replies?.some((r) => r.ar?.trim() === playingText);

  useEffect(() => {
    if (sequencing && playingText === item.ar.trim()) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [sequencing, playingText, item.ar]);

  return (
    <article ref={ref} className={"card" + (open ? " open" : "") + (active ? " active" : "")} data-testid="phrase">
      <div className="card-main">
        <AudioButtons ar={item.ar} stack />
        <div className="card-text" onClick={() => setOpen((o) => !o)}>
          {showCategory && <div className="crumb">{item.catTitle}</div>}
          <div className="card-head">
            <span className="translit big">{item.translit}</span>
            <Arabic>{item.ar}</Arabic>
            {learned && (
              <span className="learned-badge" title="Learned">
                ✓
              </span>
            )}
          </div>
          <Phonetic translit={item.translit} />
          <Meaning>{item.en}</Meaning>
          {!open && item.replies?.length > 0 && (
            <div className="reply-hint">↩ {item.replies.map((r) => r.translit).join(" · ")}</div>
          )}
        </div>
        <div className="card-side">
          <FavButton itemKey={item.key} />
          <button
            type="button"
            className="more-btn"
            aria-expanded={open}
            aria-label={open ? "Hide details" : "Show details"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? "−" : "+"}
          </button>
        </div>
      </div>

      {open && (
        <div className="card-details">
          {item.note && <p className="note">{item.note}</p>}

          {item.alt?.length > 0 && (
            <div className="detail-block">
              <h4>Other forms</h4>
              {item.alt.map((a, i) => (
                <Line key={i} {...a} />
              ))}
            </div>
          )}

          {item.replies?.length > 0 && (
            <div className="detail-block">
              <h4>Reply with</h4>
              {item.replies.map((r, i) => (
                <div key={i}>
                  <Line {...r} />
                  {r.alt?.map((a, j) => (
                    <div className="indent" key={j}>
                      <Line {...a} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {item.breakdown?.length > 0 && (
            <div className="detail-block">
              <h4>Word by word</h4>
              <div className="breakdown">
                {item.breakdown.map((b, i) => (
                  <button
                    type="button"
                    key={i}
                    className={"chip" + (b.ar ? "" : " silent")}
                    onClick={() => b.ar && play(b.ar)}
                    disabled={!b.ar}
                    title={b.ar ? "Play this word" : undefined}
                  >
                    <span className="translit">{b.translit}</span>
                    <span className="chip-en">{b.en}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {item.grammar?.length > 0 && (
            <div className="detail-block">
              <h4>Grammar</h4>
              <div className="grammar-links">
                {item.grammar.map((g) => (
                  <a key={g} href={`#/grammar/${g}`} className="glink">
                    {grammarById.get(g)?.title || g}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="detail-block">
            <h4>Say it yourself</h4>
            <div className="detail-actions">
              <Recorder ar={item.ar} />
              <button
                type="button"
                className={"btn small" + (learned ? " learned-on" : "")}
                aria-pressed={learned}
                onClick={() => mark(item.key, !learned)}
              >
                {learned ? "✓ Learned" : "Mark learned"}
              </button>
            </div>
          </div>
          <FlagAudio item={item} />
        </div>
      )}
    </article>
  );
}

/** "Audio sounds wrong" toggle: collects clips to report (Settings → Audio problems). */
export function FlagAudio({ item }) {
  const { isFlagged, toggle } = useAudioFlags();
  const on = isFlagged(item.ar);
  return (
    <button
      type="button"
      className={"linklike flag" + (on ? " on" : "")}
      aria-pressed={on}
      data-testid="flag-audio"
      onClick={() => toggle({ ar: item.ar, translit: item.translit, en: item.en })}
    >
      {on ? "🚩 Reported as sounding wrong (tap to undo)" : "🚩 Audio sounds wrong?"}
    </button>
  );
}
