import { useState } from "react";
import { play } from "./audio.js";
import { grammarById } from "./data.js";
import { useFavorites, useSettings } from "./store.js";

/** Normal + slow play buttons for one Arabic string. */
export function AudioButtons({ ar, small }) {
  if (!ar) return null;
  const cls = small ? "audio-btn small" : "audio-btn";
  return (
    <span className="audio-pair">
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

/** Compact line: audio, transliteration, Arabic, meaning. Used for examples, replies and alt forms. */
export function Line({ translit, ar, en, label, contrast }) {
  return (
    <div className={"line" + (contrast ? " contrast" : "")}>
      <AudioButtons ar={ar} small />
      <div className="line-text">
        {label && <span className="tag">{label}</span>}
        <span className="translit">{translit}</span> <Arabic>{ar}</Arabic>
        {en && <div className="en">{en}</div>}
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

/** A full phrase: primary transliteration, Arabic, English, and expandable details. */
export function PhraseCard({ item, showCategory }) {
  const [open, setOpen] = useState(false);
  const hasDetails =
    item.alt?.length || item.replies?.length || item.breakdown?.length || item.note || item.grammar?.length;

  return (
    <article className={"card" + (open ? " open" : "")} data-testid="phrase">
      <div className="card-main">
        <AudioButtons ar={item.ar} />
        <div className="card-text" onClick={() => hasDetails && setOpen((o) => !o)}>
          {showCategory && <div className="crumb">{item.catTitle}</div>}
          <div className="card-head">
            <span className="translit big">{item.translit}</span>
            <Arabic>{item.ar}</Arabic>
          </div>
          <div className="en">{item.en}</div>
          {!open && item.replies?.length > 0 && (
            <div className="reply-hint">↩ {item.replies.map((r) => r.translit).join(" · ")}</div>
          )}
        </div>
        <div className="card-side">
          <FavButton itemKey={item.key} />
          {hasDetails && (
            <button
              type="button"
              className="more-btn"
              aria-expanded={open}
              aria-label={open ? "Hide details" : "Show details"}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? "−" : "+"}
            </button>
          )}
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
        </div>
      )}
    </article>
  );
}
