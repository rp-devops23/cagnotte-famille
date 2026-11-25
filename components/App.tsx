"use client";

import { useCallback, useEffect, useState } from "react";
import Login from "./Login";
import Home from "./Home";
import Movements from "./Movements";
import Trips from "./Trips";
import Family from "./Family";
import { api, type Goal, type Member, type Tx } from "./lib";

const TABS = [
  { id: "home", label: "Accueil", icon: "🏠" },
  { id: "moves", label: "Mouvements", icon: "💶" },
  { id: "trips", label: "Voyages", icon: "✈️" },
  { id: "family", label: "Famille", icon: "👨‍👩‍👧‍👦" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

export type AppData = {
  me: Member;
  members: Member[];
  txs: Tx[];
  goal: Goal;
  balance: number;
  reload: () => Promise<void>;
  go: (t: TabId) => void;
};

export default function App() {
  const [me, setMe] = useState<Member | null | undefined>(undefined);
  const [members, setMembers] = useState<Member[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [goal, setGoal] = useState<Goal>({ amountCents: 500000, label: "" });
  const [tab, setTab] = useState<TabId>("home");
  const [error, setError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const [{ member }, { members }] = await Promise.all([
        api<{ member: Member | null }>("/api/session"),
        api<{ members: Member[] }>("/api/members"),
      ]);
      setMembers(members);
      setMe(member);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setMe(null);
    }
  }, []);

  const reload = useCallback(async () => {
    const [{ members }, { transactions }, { goal }] = await Promise.all([
      api<{ members: Member[] }>("/api/members"),
      api<{ transactions: Tx[] }>("/api/transactions"),
      api<{ goal: Goal }>("/api/settings"),
    ]);
    setMembers(members);
    setTxs(transactions);
    setGoal(goal);
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (me) reload().catch((e) => setError((e as Error).message));
  }, [me, reload]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  if (me === undefined) {
    return (
      <div className="grid min-h-screen place-items-center text-5xl">
        <span className="animate-bounce">🧳</span>
      </div>
    );
  }

  if (!me) return <Login members={members} error={error} onDone={loadSession} />;

  const balance = txs.reduce((s, t) => s + (t.kind === "depot" ? t.amount_cents : -t.amount_cents), 0);
  const data: AppData = { me, members, txs, goal, balance, reload, go: setTab };

  return (
    <div className="mx-auto min-h-screen max-w-2xl pb-28">
      <header className="flex items-center justify-between px-4 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-3xl">🧳</span>
          <div>
            <h1 className="h-display text-2xl font-bold leading-none text-sea-dark">Cagnotte Famille</h1>
            <p className="text-xs font-semibold text-ink/50">Ensemble, on part en voyage</p>
          </div>
        </div>
        <button onClick={() => setTab("family")} className="flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-1 text-sm font-bold shadow-sm ring-1 ring-black/5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-sun-light text-lg">{me.emoji}</span>
          {me.name}
        </button>
      </header>

      {error && (
        <div className="mx-4 mb-3 rounded-2xl bg-coral-light px-4 py-3 text-sm font-semibold text-coral">{error}</div>
      )}

      <main className="px-4">
        {tab === "home" && <Home {...data} />}
        {tab === "moves" && <Movements {...data} />}
        {tab === "trips" && <Trips {...data} />}
        {tab === "family" && <Family {...data} onLogout={loadSession} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/95 backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold transition ${tab === t.id ? "text-sea" : "text-ink/45"}`}
            >
              <span className={`text-2xl transition ${tab === t.id ? "scale-110" : "grayscale-[60%]"}`}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
