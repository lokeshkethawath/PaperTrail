"use client";

import { useState } from "react";
import type { CustomerView } from "@/lib/domain/customer";

export function StatusLookup() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<CustomerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function lookUp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, email }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setError(body.error ?? "Something went wrong. Please try again.");
      else setResult(body as CustomerView);
    } catch {
      setError("We couldn't reach our server. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="card" onSubmit={lookUp}>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="ref">Order reference</label>
          <input id="ref" type="text" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="PT-1003" required style={{ width: "100%" }} />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required style={{ width: "100%" }} />
        </div>
        <button type="submit" disabled={busy}>
          {busy ? "Looking…" : "Show my order"}
        </button>
        {error && <div className="error">{error}</div>}
      </form>

      {result && (
        <div className="card" style={{ marginTop: 16 }} aria-live="polite">
          <p className="small" style={{ margin: 0 }}>
            {result.reference} · {result.service}
          </p>
          <h2 style={{ marginTop: 4 }}>
            {result.firstName ? `Hi ${result.firstName}, ` : ""}
            {result.headline.charAt(0).toLowerCase() + result.headline.slice(1)}
          </h2>
          <p>{result.message}</p>
          {result.expectedBy && (
            <p>
              We aim to have this finished by <strong>{result.expectedBy}</strong>.
            </p>
          )}
          <ol className="steps">
            {result.steps.map((s, i) => (
              <li key={s.label} className={`${s.state}${s.state === "current" && result.paused ? " paused" : ""}`}>
                <span className="dot">{s.state === "done" ? "✓" : s.state === "current" && result.paused ? "‖" : i + 1}</span>
                {s.label}
                {s.state === "current" && result.paused && " (paused)"}
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
