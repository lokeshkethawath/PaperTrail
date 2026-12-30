"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { describeAdvance, type ActionType } from "@/lib/domain/transitions";
import type { OrderStage } from "@/lib/domain/types";

/**
 * Buttons for the moves the rules currently allow. The server re-checks
 * everything, so this only decides what to *offer*.
 */
export function ActionPanel(props: {
  reference: string;
  version: number;
  stage: OrderStage;
  actions: ActionType[];
  holdReason: string | null;
}) {
  const router = useRouter();
  const [actor, setActor] = useState("");
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<"HOLD" | "UPDATE_HOLD_REASON" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Remember the person's name between orders; this is not a login.
  useEffect(() => setActor(localStorage.getItem("papertrail.actor") ?? ""), []);

  async function send(action: Record<string, unknown>) {
    setError(null);
    if (!actor.trim()) {
      setError("Type your name first, so the history shows who made the change.");
      return;
    }
    setBusy(true);
    try {
      localStorage.setItem("papertrail.actor", actor.trim());
      const res = await fetch(`/api/orders/${props.reference}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actor, expectedVersion: props.version, action }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Request failed (${res.status})`);
        if (res.status === 409) router.refresh();
        return;
      }
      setMode(null);
      setReason("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const advanceLabel = describeAdvance({ stage: props.stage, heldFrom: null, holdReason: null });

  return (
    <div>
      <label htmlFor="actor">Your name</label>
      <input id="actor" type="text" value={actor} onChange={(e) => setActor(e.target.value)} placeholder="e.g. Riya" />

      {props.actions.length === 0 && <p className="small">Delivered. There is nothing left to do.</p>}

      <div className="actions">
        {props.actions.includes("ADVANCE") && advanceLabel && (
          <button disabled={busy} onClick={() => send({ type: "ADVANCE" })}>
            {advanceLabel}
          </button>
        )}
        {props.actions.includes("HOLD") && (
          <button className="warn" disabled={busy} onClick={() => setMode(mode === "HOLD" ? null : "HOLD")}>
            Put on hold…
          </button>
        )}
        {props.actions.includes("RESUME") && (
          <button disabled={busy} onClick={() => send({ type: "RESUME" })}>
            Take off hold
          </button>
        )}
        {props.actions.includes("UPDATE_HOLD_REASON") && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              setReason(props.holdReason ?? "");
              setMode(mode === "UPDATE_HOLD_REASON" ? null : "UPDATE_HOLD_REASON");
            }}
          >
            {props.holdReason ? "Change hold reason…" : "Add hold reason…"}
          </button>
        )}
      </div>

      {mode && (
        <form
          style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            send({ type: mode, reason });
          }}
        >
          <label htmlFor="reason">Reason (internal, not shown to the customer)</label>
          <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus />
          <div className="actions">
            <button type="submit" disabled={busy}>
              {mode === "HOLD" ? "Put on hold" : "Save reason"}
            </button>
            <button type="button" className="secondary" onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <div className="error">{error}</div>}
    </div>
  );
}
