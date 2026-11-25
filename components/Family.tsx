"use client";

import { useState } from "react";
import type { AppData } from "./App";
import { api, euros } from "./lib";

export default function Family({ me, members, txs, goal, reload, onLogout }: AppData & { onLogout: () => void }) {
  const [goalAmount, setGoalAmount] = useState(String(goal.amountCents / 100));
  const [goalLabel, setGoalLabel] = useState(goal.label);
  const [msg, setMsg] = useState<string | null>(null);
  const year = new Date().getFullYear();

  const total = (id: number) => txs.filter((t) => t.kind === "depot" && t.member_id === id).reduce((s, t) => s + t.amount_cents, 0);
  const adults = members.filter((m) => m.is_adult);
  const kids = members.filter((m) => !m.is_adult);

  async function logout() {
    await api("/api/session", { method: "DELETE" });
    onLogout();
  }
  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/settings", { method: "PUT", json: { amount: Number(goalAmount.replace(",", ".")), label: goalLabel } });
      setMsg("Objectif mis à jour ✓");
      reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  async function patch(id: number, body: object, done: string) {
    try {
      await api(`/api/members/${id}`, { method: "PATCH", json: body });
      setMsg(done);
      reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="h-display text-lg font-semibold">Les voyageurs</h2>
        <p className="text-sm text-ink/60">
          {adults.length} adultes et {kids.length} enfants : c&apos;est pour ce groupe que les idées de voyage sont calculées.
        </p>
        <ul className="mt-3 divide-y divide-black/5">
          {adults.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sun-light text-xl">{m.emoji}</span>
              <div className="flex-1">
                <p className="font-bold">
                  {m.name} {m.is_admin && <span className="chip bg-sea-light text-sea">admin</span>}
                </p>
                <p className="text-xs text-ink/50">{m.has_pin ? "Code défini" : "Pas encore connecté·e"}</p>
              </div>
              <span className="text-sm font-extrabold text-leaf">{euros(total(m.id), { decimals: false })}</span>
              {me.is_admin && m.has_pin && m.id !== me.id && (
                <button
                  className="text-xs font-bold text-ink/40 hover:text-coral"
                  onClick={() => confirm(`Réinitialiser le code de ${m.name} ? Il/elle en choisira un nouveau à la prochaine connexion.`) && patch(m.id, { resetPin: true }, `Code de ${m.name} réinitialisé.`)}
                >
                  Réinit. code
                </button>
              )}
            </li>
          ))}
          {kids.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sea-light text-xl">{m.emoji}</span>
              <div className="flex-1">
                <p className="font-bold">{m.name}</p>
                <p className="text-xs text-ink/50">{m.birth_year ? `${year - m.birth_year} an(s) environ (né·e en ${m.birth_year})` : "Âge inconnu"}</p>
              </div>
              {me.is_admin && (
                <select
                  className="rounded-xl border border-black/10 bg-white px-2 py-1 text-sm"
                  value={m.birth_year ?? ""}
                  onChange={(e) => patch(m.id, { birthYear: e.target.value ? Number(e.target.value) : null }, "Année de naissance mise à jour.")}
                >
                  {Array.from({ length: 18 }, (_, i) => year - i).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              )}
            </li>
          ))}
        </ul>
      </section>

      {me.is_admin && (
        <form onSubmit={saveGoal} className="card space-y-3">
          <h2 className="h-display text-lg font-semibold">🎯 Objectif de la cagnotte</h2>
          <label className="block">
            <span className="label">Nom de l&apos;objectif</span>
            <input className="input" value={goalLabel} onChange={(e) => setGoalLabel(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Montant visé (€)</span>
            <input className="input" inputMode="decimal" value={goalAmount} onChange={(e) => setGoalAmount(e.target.value)} />
          </label>
          <button className="btn-primary w-full">Enregistrer l&apos;objectif</button>
        </form>
      )}

      {msg && <p className="rounded-2xl bg-sea-light px-4 py-2 text-sm font-bold text-sea-dark">{msg}</p>}

      <section className="card space-y-2 text-sm text-ink/70">
        <h2 className="h-display text-lg font-semibold text-ink">Comment ça marche ?</h2>
        <p>💶 Au lieu d&apos;offrir des cadeaux aux anniversaires et aux fêtes, chacun verse ce qu&apos;il veut, quand il veut, sur le compte épargne commun.</p>
        <p>📝 Après un virement, ajoute-le ici : le solde est la somme des versements moins les retraits.</p>
        <p>✈️ Chaque mois, des idées de voyage adaptées au solde arrivent dans l&apos;onglet Voyages. Votez pour choisir ensemble !</p>
      </section>

      <button className="btn-ghost w-full" onClick={logout}>
        Se déconnecter
      </button>
    </div>
  );
}
