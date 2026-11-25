"use client";

import { useState } from "react";
import type { AppData } from "./App";
import AddTx from "./AddTx";
import { api, dateFr, euros } from "./lib";

export default function Movements({ me, members, txs, balance, reload }: AppData) {
  const [filter, setFilter] = useState<number | "all" | "retraits">("all");
  const [adding, setAdding] = useState(false);
  const name = (id: number | null) => members.find((m) => m.id === id);

  const shown = txs.filter((t) => (filter === "all" ? true : filter === "retraits" ? t.kind === "retrait" : t.member_id === filter));
  const groups = new Map<string, typeof shown>();
  for (const t of shown) {
    const k = t.tx_date.slice(0, 7);
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const totalIn = txs.filter((t) => t.kind === "depot").reduce((s, t) => s + t.amount_cents, 0);
  const totalOut = txs.filter((t) => t.kind === "retrait").reduce((s, t) => s + t.amount_cents, 0);

  async function remove(id: number) {
    if (!confirm("Supprimer ce mouvement ?")) return;
    try {
      await api(`/api/transactions/${id}`, { method: "DELETE" });
      reload();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card !p-3">
          <p className="text-xs font-bold text-ink/50">Versé</p>
          <p className="font-extrabold text-leaf">{euros(totalIn, { decimals: false })}</p>
        </div>
        <div className="card !p-3">
          <p className="text-xs font-bold text-ink/50">Retiré</p>
          <p className="font-extrabold text-coral">{euros(totalOut, { decimals: false })}</p>
        </div>
        <div className="card !p-3">
          <p className="text-xs font-bold text-ink/50">Solde</p>
          <p className="font-extrabold text-sea">{euros(balance, { decimals: false })}</p>
        </div>
      </div>

      {adding ? (
        <AddTx me={me} members={members} onSaved={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn-primary w-full py-3" onClick={() => setAdding(true)}>
          ➕ Nouveau mouvement
        </button>
      )}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[
          { k: "all" as const, l: "Tout" },
          ...members.filter((m) => m.is_adult).map((m) => ({ k: m.id, l: `${m.emoji} ${m.name}` })),
          { k: "retraits" as const, l: "🧾 Retraits" },
        ].map((f) => (
          <button
            key={String(f.k)}
            onClick={() => setFilter(f.k)}
            className={`chip shrink-0 !px-3 !py-1.5 !text-sm ring-1 ${filter === f.k ? "bg-ink text-white ring-ink" : "bg-white ring-black/10"}`}
          >
            {f.l}
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="card text-center text-sm text-ink/60">Rien à afficher.</p>}

      {[...groups].map(([month, list]) => (
        <section key={month}>
          <h3 className="mb-2 px-1 text-sm font-extrabold text-ink/50 capitalize">{dateFr(month + "-01", { month: "long", year: "numeric" })}</h3>
          <ul className="card divide-y divide-black/5 !py-1">
            {list.map((t) => {
              const canDelete = me.is_admin || t.created_by === me.id;
              const author = name(t.created_by);
              return (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sand text-xl">
                    {t.kind === "depot" ? name(t.member_id)?.emoji ?? "💶" : "🧾"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">
                      {t.kind === "depot" ? `${name(t.member_id)?.name ?? "?"} · ${t.occasion ?? "Versement"}` : `Retrait · ${t.note ?? t.occasion}`}
                    </p>
                    {t.kind === "depot" && t.note && <p className="text-sm text-ink/70">« {t.note} »</p>}
                    <p className="text-xs text-ink/45">
                      {dateFr(t.tx_date, { day: "numeric", month: "short" })}
                      {author && author.id !== t.member_id ? ` · noté par ${author.name}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-extrabold tabular-nums ${t.kind === "depot" ? "text-leaf" : "text-coral"}`}>
                      {t.kind === "depot" ? "+" : "−"}
                      {euros(t.amount_cents)}
                    </p>
                    {canDelete && (
                      <button onClick={() => remove(t.id)} className="text-xs font-bold text-ink/35 hover:text-coral">
                        Supprimer
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
