"use client";

import { useState } from "react";
import { api, OCCASIONS, type Member } from "./lib";

export default function AddTx({ me, members, onSaved, onCancel }: { me: Member; members: Member[]; onSaved: () => void; onCancel?: () => void }) {
  const adults = members.filter((m) => m.is_adult);
  const [kind, setKind] = useState<"depot" | "retrait">("depot");
  const [memberId, setMemberId] = useState(me.id);
  const [amount, setAmount] = useState("");
  const [occasion, setOccasion] = useState("Versement libre");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api("/api/transactions", {
        method: "POST",
        json: { kind, memberId, amount: Number(amount.replace(",", ".")), occasion: kind === "depot" ? occasion : null, note, date },
      });
      setAmount("");
      setNote("");
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/5 p-1">
        {(["depot", "retrait"] as const).map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => setKind(k)}
            className={`rounded-xl py-2 font-bold transition ${kind === k ? (k === "depot" ? "bg-leaf text-white" : "bg-coral text-white") : "text-ink/60"}`}
          >
            {k === "depot" ? "➕ Versement" : "➖ Retrait"}
          </button>
        ))}
      </div>

      {kind === "depot" && (
        <div>
          <span className="label">Qui verse ?</span>
          <div className="flex flex-wrap gap-2">
            {adults.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setMemberId(m.id)}
                className={`chip !px-3 !py-1.5 !text-sm ring-1 transition ${memberId === m.id ? "bg-sea text-white ring-sea" : "bg-white ring-black/10"}`}
              >
                {m.emoji} {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Montant (€)</span>
          <input className="input text-lg font-bold" inputMode="decimal" placeholder="50" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </label>
        <label>
          <span className="label">Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      {kind === "depot" && (
        <label className="block">
          <span className="label">Occasion</span>
          <select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
            {OCCASIONS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      )}

      <label className="block">
        <span className="label">{kind === "depot" ? "Petit mot (facultatif)" : "Raison du retrait"}</span>
        <input
          className="input"
          placeholder={kind === "depot" ? "Ex. : à la place du cadeau de Conrad 🎂" : "Ex. : acompte du gîte"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          required={kind === "retrait"}
        />
      </label>

      {err && <p className="text-sm font-bold text-coral">{err}</p>}

      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
