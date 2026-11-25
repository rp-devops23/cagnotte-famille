"use client";

import { useCallback, useEffect, useState } from "react";
import type { AppData } from "./App";
import { api, dateFr, euros, type Batch, type Comment, type Idea, type Member, type Vote } from "./lib";

type Data = { batches: Batch[]; ideas: Idea[]; votes: Vote[]; comments: Comment[] };

export default function Trips({ me, members, balance }: AppData) {
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState<"latest" | "top" | "all">("latest");
  const [generating, setGenerating] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>("/api/ideas"));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function generate() {
    setGenerating(true);
    setErr(null);
    try {
      await api("/api/ideas/generate", { method: "POST" });
      await load();
      setView("latest");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  if (!data) return <p className="py-10 text-center text-4xl animate-pulse">✈️</p>;

  const score = (id: number) => data.votes.filter((v) => v.idea_id === id).reduce((s, v) => s + v.value, 0);
  const top = [...data.ideas].filter((i) => score(i.id) > 0).sort((a, b) => score(b.id) - score(a.id)).slice(0, 10);

  return (
    <div className="space-y-4">
      <section className="card bg-gradient-to-br from-sun-light to-white">
        <h2 className="h-display text-xl font-semibold">Où partir avec {euros(balance, { decimals: false })} ?</h2>
        <p className="mt-1 text-sm text-ink/70">
          Chaque 1er du mois, l&apos;assistant cherche sur les grands sites de voyage 3 idées que la cagnotte peut payer pour toute la famille.
          Votez 👍 ou 👎 : les idées suivantes tiendront compte de vos goûts.
        </p>
        <button className="btn-primary mt-4 w-full" onClick={generate} disabled={generating}>
          {generating ? "Recherche en cours… (1 à 3 minutes)" : "🔎 Chercher de nouvelles idées maintenant"}
        </button>
        {generating && <p className="mt-2 text-center text-xs text-ink/50">L&apos;assistant compare les prix sur le web, ne ferme pas la page.</p>}
        {err && <p className="mt-2 text-sm font-bold text-coral">{err}</p>}
      </section>

      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-black/5 p-1 text-sm">
        {([["latest", "Ce mois-ci"], ["top", "Coups de cœur"], ["all", "Historique"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} className={`rounded-xl py-2 font-bold ${view === k ? "bg-white shadow-sm" : "text-ink/55"}`}>
            {l}
          </button>
        ))}
      </div>

      {data.batches.length === 0 && (
        <p className="card text-center text-ink/60">Pas encore d&apos;idées. Lance une première recherche ! 🌍</p>
      )}

      {view === "top" &&
        (top.length === 0 ? (
          <p className="card text-center text-sm text-ink/60">Aucune idée n&apos;a encore reçu de 👍.</p>
        ) : (
          top.map((i) => <IdeaCard key={i.id} idea={i} data={data} me={me} members={members} balance={balance} onChange={load} />)
        ))}

      {view !== "top" &&
        (view === "latest" ? data.batches.slice(0, 1) : data.batches).map((b) => (
          <section key={b.id} className="space-y-3">
            <div className="px-1">
              <p className="text-sm font-extrabold text-ink/50">
                {dateFr(b.created_at)} · solde {euros(b.balance_cents, { decimals: false })} · {b.trigger === "auto" ? "recherche mensuelle" : "à la demande"}
              </p>
              {b.intro && <p className="mt-0.5 text-sm text-ink/70">{b.intro}</p>}
            </div>
            {data.ideas
              .filter((i) => i.batch_id === b.id)
              .map((i) => (
                <IdeaCard key={i.id} idea={i} data={data} me={me} members={members} balance={balance} onChange={load} />
              ))}
          </section>
        ))}
    </div>
  );
}

function IdeaCard({ idea, data, me, members, balance, onChange }: { idea: Idea; data: Data; me: Member; members: Member[]; balance: number; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const votes = data.votes.filter((v) => v.idea_id === idea.id);
  const mine = votes.find((v) => v.member_id === me.id)?.value ?? 0;
  const comments = data.comments.filter((c) => c.idea_id === idea.id);
  const who = (id: number | null) => members.find((m) => m.id === id);
  const affordable = idea.total_estimate_cents !== null && idea.total_estimate_cents <= balance;

  async function vote(v: 1 | -1) {
    await api(`/api/ideas/${idea.id}/vote`, { method: "POST", json: { value: mine === v ? 0 : v } });
    onChange();
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    await api(`/api/ideas/${idea.id}/comments`, { method: "POST", json: { body: comment } });
    setComment("");
    onChange();
  }

  return (
    <article className="card space-y-3">
      <div className="flex items-start gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sea-light text-3xl">{idea.emoji ?? "✈️"}</span>
        <div className="min-w-0">
          <h3 className="h-display text-lg leading-tight font-semibold">{idea.title}</h3>
          <p className="text-sm font-semibold text-ink/60">📍 {idea.destination}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {idea.total_estimate_cents !== null && (
              <span className={`chip ${affordable ? "bg-leaf-light text-leaf" : "bg-coral-light text-coral"}`}>
                ~{euros(idea.total_estimate_cents, { decimals: false })} {affordable ? "✓ dans le budget" : "· pas encore"}
              </span>
            )}
            {idea.duration && <span className="chip bg-black/5">🗓️ {idea.duration}</span>}
            {idea.best_period && <span className="chip bg-black/5">☀️ {idea.best_period}</span>}
          </div>
        </div>
      </div>

      <p className="text-[15px] leading-relaxed">{idea.summary}</p>

      {open && (
        <div className="space-y-2 rounded-2xl bg-sand p-4 text-sm">
          {idea.transport && <Detail icon="🚆" title="Transport" text={idea.transport} />}
          {idea.accommodation && <Detail icon="🏡" title="Hébergement" text={idea.accommodation} />}
          {idea.budget_detail && <Detail icon="💶" title="Budget" text={idea.budget_detail} />}
          {idea.kids_notes && <Detail icon="🧸" title="Pour les enfants" text={idea.kids_notes} />}
          {idea.sources.length > 0 && (
            <div>
              <p className="font-extrabold">🔗 Sources consultées</p>
              <ul className="mt-1 space-y-0.5">
                {idea.sources.map((s) => (
                  <li key={s.url} className="truncate">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-sea underline decoration-sea/30">
                      {s.title || s.url}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-ink/50">Prix estimés au moment de la recherche, à vérifier avant de réserver.</p>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="text-sm font-bold text-sea">
        {open ? "Moins de détails" : "Plus de détails (budget, transport, liens)"}
      </button>

      <div className="flex items-center gap-2 border-t border-black/5 pt-3">
        <button onClick={() => vote(1)} className={`btn !px-3 !py-1.5 ${mine === 1 ? "bg-leaf text-white" : "bg-leaf-light text-leaf"}`}>
          👍 {votes.filter((v) => v.value === 1).length}
        </button>
        <button onClick={() => vote(-1)} className={`btn !px-3 !py-1.5 ${mine === -1 ? "bg-coral text-white" : "bg-coral-light text-coral"}`}>
          👎 {votes.filter((v) => v.value === -1).length}
        </button>
        <div className="ml-auto flex -space-x-1.5">
          {votes.map((v) => (
            <span key={v.member_id} title={`${who(v.member_id)?.name} ${v.value === 1 ? "aime" : "n'aime pas"}`} className={`grid h-7 w-7 place-items-center rounded-full text-sm ring-2 ring-white ${v.value === 1 ? "bg-leaf-light" : "bg-coral-light"}`}>
              {who(v.member_id)?.emoji}
            </span>
          ))}
        </div>
      </div>

      {comments.length > 0 && (
        <ul className="space-y-1.5">
          {comments.map((c) => (
            <li key={c.id} className="rounded-2xl bg-sand px-3 py-2 text-sm">
              <span className="font-extrabold">
                {who(c.member_id)?.emoji} {who(c.member_id)?.name ?? "?"}
              </span>{" "}
              {c.body}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={send} className="flex gap-2">
        <input className="input !py-2 text-sm" placeholder="Un avis ? Une envie ?" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
        <button className="btn-ghost !py-2 text-sm" disabled={!comment.trim()}>
          Envoyer
        </button>
      </form>
    </article>
  );
}

function Detail({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div>
      <p className="font-extrabold">
        {icon} {title}
      </p>
      <p className="whitespace-pre-line text-ink/80">{text}</p>
    </div>
  );
}
