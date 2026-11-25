"use client";

import { useEffect, useState } from "react";
import type { AppData } from "./App";
import AddTx from "./AddTx";
import { api, dateFr, euros, type Idea } from "./lib";

export default function Home({ me, members, txs, goal, balance, reload, go }: AppData) {
  const [adding, setAdding] = useState(false);
  const [latest, setLatest] = useState<Idea | null>(null);
  const pct = Math.max(0, Math.min(100, (balance / goal.amountCents) * 100));
  const year = new Date().getFullYear();

  useEffect(() => {
    api<{ ideas: Idea[] }>("/api/ideas")
      .then(({ ideas }) => setLatest(ideas.at(-1) ?? null))
      .catch(() => {});
  }, []);

  const byMember = members
    .filter((m) => m.is_adult)
    .map((m) => ({
      m,
      total: txs.filter((t) => t.kind === "depot" && t.member_id === m.id && t.tx_date.startsWith(String(year))).reduce((s, t) => s + t.amount_cents, 0),
    }))
    .sort((a, b) => b.total - a.total);
  const maxM = Math.max(1, ...byMember.map((b) => b.total));
  const name = (id: number | null) => members.find((m) => m.id === id);

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sea to-sea-dark p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -top-6 -right-4 text-[7rem] opacity-15">🌴</div>
        <p className="text-sm font-bold text-white/70">Dans la cagnotte</p>
        <p className="h-display mt-1 text-5xl font-bold tracking-tight">{euros(balance)}</p>
        <div className="mt-5">
          <div className="flex justify-between text-xs font-bold text-white/80">
            <span>🎯 {goal.label}</span>
            <span>{euros(goal.amountCents, { decimals: false })}</span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-sun transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-white/70">
            {pct >= 100 ? "Objectif atteint ! On fait les valises ? 🎉" : `${Math.round(pct)} % — encore ${euros(goal.amountCents - balance, { decimals: false })}`}
          </p>
        </div>
      </section>

      {adding ? (
        <AddTx me={me} members={members} onSaved={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn w-full bg-sun py-3.5 text-lg text-ink shadow-sm hover:brightness-95" onClick={() => setAdding(true)}>
          ➕ Ajouter un versement
        </button>
      )}

      {latest && (
        <button onClick={() => go("trips")} className="card flex w-full items-center gap-4 text-left transition hover:ring-sea/30">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sea-light text-3xl">{latest.emoji ?? "✈️"}</span>
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wide text-sea uppercase">Dernière idée de voyage</p>
            <p className="truncate font-extrabold">{latest.title}</p>
            <p className="truncate text-sm text-ink/60">
              {latest.destination}
              {latest.total_estimate_cents ? ` · ~${euros(latest.total_estimate_cents, { decimals: false })}` : ""}
            </p>
          </div>
          <span className="ml-auto text-ink/30">›</span>
        </button>
      )}

      <section className="card">
        <h2 className="h-display text-lg font-semibold">Contributions {year}</h2>
        <div className="mt-3 space-y-2.5">
          {byMember.map(({ m, total }) => (
            <div key={m.id} className="flex items-center gap-3">
              <span className="w-24 shrink-0 truncate text-sm font-bold">
                {m.emoji} {m.name}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/5">
                <div className="h-full rounded-full bg-leaf" style={{ width: `${(total / maxM) * 100}%` }} />
              </div>
              <span className="w-20 shrink-0 text-right text-sm font-bold tabular-nums">{euros(total, { decimals: false })}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="flex items-center justify-between">
          <h2 className="h-display text-lg font-semibold">Derniers mouvements</h2>
          <button onClick={() => go("moves")} className="text-sm font-bold text-sea">
            Tout voir
          </button>
        </div>
        {txs.length === 0 ? (
          <p className="mt-3 text-sm text-ink/60">Aucun versement pour l&apos;instant. Lance la cagnotte ! 🚀</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/5">
            {txs.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2.5">
                <span className="text-xl">{t.kind === "depot" ? name(t.member_id)?.emoji ?? "💶" : "🧾"}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {t.kind === "depot" ? `${name(t.member_id)?.name ?? "?"} · ${t.occasion ?? "Versement"}` : t.note ?? t.occasion}
                  </p>
                  <p className="text-xs text-ink/50">{dateFr(t.tx_date)}</p>
                </div>
                <span className={`font-extrabold tabular-nums ${t.kind === "depot" ? "text-leaf" : "text-coral"}`}>
                  {t.kind === "depot" ? "+" : "−"}
                  {euros(t.amount_cents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
