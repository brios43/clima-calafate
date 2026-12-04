"use client";
import { useState } from "react";

export function ReportText({ initial, hint }: { initial: string; hint: string }) {
  const [text, setText] = useState(initial);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="report">
      <div className="report-actions">
        <button onClick={copy}>{copied ? "¡Copiado!" : "Copiar texto"}</button>
        <a className="btn secondary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          Enviar por WhatsApp
        </a>
        {text !== initial && (
          <button className="ghost" onClick={() => setText(initial)}>
            Restaurar
          </button>
        )}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Texto del reporte (editable)" />
      <p className="hint">{hint}</p>
    </div>
  );
}
