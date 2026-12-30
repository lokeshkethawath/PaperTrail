"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { describeAdvance, type ActionType } from "@/lib/domain/transitions";
import type { OrderStage } from "@/lib/domain/types";
import { IconAlert, IconArrowRight, IconEdit, IconPause, IconPlay } from "./icons";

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

  if (props.actions.length === 0) {
    return <p className="muted">This order has been delivered. There is nothing left to do.</p>;
  }

  return (
    <div>
      <div className="field">
        <label htmlFor="actor">
          Your name <span className="hint">· recorded in the history</span>
        </label>
        <input id="actor" type="text" value={actor} onChange={(e) => setActor(e.target.value)} placeholder="e.g. Riya" />
      </div>

      <div className="btn-row">
        {props.actions.includes("ADVANCE") && advanceLabel && (
          <button className="btn btn-primary" disabled={busy} onClick={() => send({ type: "ADVANCE" })}>
            {advanceLabel} <IconArrowRight />
          </button>
        )}
        {props.actions.includes("RESUME") && (
          <button className="btn btn-primary" disabled={busy} onClick={() => send({ type: "RESUME" })}>
            <IconPlay /> Take off hold
          </button>
        )}
        {props.actions.includes("HOLD") && (
          <button className="btn btn-hold" disabled={busy} onClick={() => setMode(mode === "HOLD" ? null : "HOLD")}>
            <IconPause /> Put on hold
          </button>
        )}
        {props.actions.includes("UPDATE_HOLD_REASON") && (
          <button
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => {
              setReason(props.holdReason ?? "");
              setMode(mode === "UPDATE_HOLD_REASON" ? null : "UPDATE_HOLD_REASON");
            }}
          >
            <IconEdit /> {props.holdReason ? "Change reason" : "Add reason"}
          </button>
        )}
      </div>

      {mode && (
        <form
          className="fade-in"
          style={{ marginTop: 16 }}
          onSubmit={(e) => {
            e.preventDefault();
            send({ type: mode, reason });
          }}
        >
          <div className="field">
            <label htmlFor="reason">
              Reason <span className="hint">· internal, never shown to the customer</span>
            </label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="e.g. Passport scan unreadable, asked customer for a new one"
              autoFocus
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {mode === "HOLD" ? "Put on hold" : "Save reason"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="alert alert-error fade-in">
          <IconAlert /> {error}
        </div>
      )}
    </div>
  );
}
