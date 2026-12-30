"use client";

import { useState } from "react";
import type { CustomerView } from "@/lib/domain/customer";
import { IconAlert, IconCalendar, IconCheck, IconFile, IconPause } from "./icons";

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

  const done = result?.steps.every((s) => s.state === "done");

  return (
    <>
      <form className="public-card" onSubmit={lookUp}>
        <div className="field">
          <label htmlFor="ref">Order reference</label>
          <input id="ref" type="text" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="PT-1003" required autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Looking it up…" : "Track my order"}
        </button>
        {error && (
          <div className="alert alert-error fade-in">
            <IconAlert /> {error}
          </div>
        )}
      </form>

      {result && (
        <div className="public-card fade-in" aria-live="polite">
          <div className="result-head">
            <span className={`result-icon ${result.paused ? "ri-paused" : done ? "ri-done" : "ri-progress"}`}>
              {result.paused ? <IconPause /> : done ? <IconCheck /> : <IconFile />}
            </span>
            <div>
              <div className="result-ref">
                {result.reference} · {result.service}
              </div>
              <h2>
                {result.firstName ? `Hi ${result.firstName}, ` : ""}
                {result.headline.charAt(0).toLowerCase() + result.headline.slice(1)}
              </h2>
            </div>
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>
            {result.message}
          </p>
          {result.expectedBy && (
            <div className="eta">
              <IconCalendar />
              <span>
                We aim to have this finished by <strong>{result.expectedBy}</strong>.
              </span>
            </div>
          )}
          <ol className="vsteps">
            {result.steps.map((s, i) => {
              const paused = s.state === "current" && result.paused;
              return (
                <li key={s.label} className={`${s.state}${paused ? " paused" : ""}`}>
                  <span className="vdot">{s.state === "done" ? <IconCheck /> : paused ? <IconPause /> : i + 1}</span>
                  <span className="vlabel">
                    {s.label}
                    {paused && <span className="vnote">Paused</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}
