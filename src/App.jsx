import starter from "../content/starter.json";
import { play } from "./audio.js";

function AudioBtn({ ar, slow }) {
  return (
    <button onClick={() => play(ar, slow)} title={slow ? "Play slowly" : "Play"}>
      {slow ? "🐢" : "🔊"}
    </button>
  );
}

export default function App() {
  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>Learn Levantine</h1>
      <h2>{starter.category}</h2>
      {starter.phrases.map((p) => (
        <div key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", margin: "0.75rem 0" }}>
          <AudioBtn ar={p.ar} />
          <AudioBtn ar={p.ar} slow />
          <strong>{p.translit}</strong>
          <span dir="rtl" lang="ar">{p.ar}</span>
          <span>— {p.en}</span>
        </div>
      ))}
    </main>
  );
}
