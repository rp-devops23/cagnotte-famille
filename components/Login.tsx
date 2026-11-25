"use client";

import { useState } from "react";
import { api, type Member } from "./lib";

export default function Login({ members, error, onDone }: { members: Member[]; error: string | null; onDone: () => void }) {
  const adults = members.filter((m) => m.is_adult);
  const [who, setWho] = useState<Member | null>(null);
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const creating = who && !who.has_pin;

  async function submit(code: string) {
    if (!who) return;
    if (creating && firstPin === null) {
      setFirstPin(code);
      setPin("");
      setMsg(null);
      return;
    }
    if (creating && firstPin !== code) {
      setFirstPin(null);
      setPin("");
      setMsg("Les deux codes ne correspondent pas. Recommence.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/session", { method: "POST", json: creating ? { memberId: who.id, newPin: code } : { memberId: who.id, pin: code } });
      onDone();
    } catch (e) {
      setMsg((e as Error).message);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  function press(d: string) {
    if (busy) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) submit(next);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center px-5 pt-14 pb-10">
      <div className="text-6xl">🧳</div>
      <h1 className="h-display mt-2 text-4xl font-bold text-sea-dark">Cagnotte Famille</h1>
      <p className="mt-1 text-center font-semibold text-ink/60">Moins de cadeaux, plus de souvenirs ensemble.</p>

      {error && <p className="mt-4 rounded-2xl bg-coral-light px-4 py-2 text-sm font-semibold text-coral">{error}</p>}

      {!who ? (
        <>
          <p className="mt-10 mb-4 font-bold text-ink/70">Qui es-tu ?</p>
          <div className="grid w-full grid-cols-2 gap-3">
            {adults.map((m) => (
              <button key={m.id} onClick={() => { setWho(m); setMsg(null); }} className="card flex items-center gap-3 !p-4 text-left transition hover:ring-sea/40 active:scale-[0.97]">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun-light text-2xl">{m.emoji}</span>
                <span className="text-lg font-extrabold">{m.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-10 flex w-full flex-col items-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl bg-sun-light text-4xl">{who.emoji}</span>
          <p className="mt-3 text-xl font-extrabold">Salut {who.name} !</p>
          <p className="mt-1 text-center text-sm font-semibold text-ink/60">
            {creating
              ? firstPin === null
                ? "Première visite : choisis ton code secret à 4 chiffres."
                : "Tape-le encore une fois pour confirmer."
              : "Tape ton code à 4 chiffres."}
          </p>
          <div className="my-6 flex gap-3">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-4 w-4 rounded-full transition ${i < pin.length ? "scale-110 bg-sea" : "bg-black/10"}`} />
            ))}
          </div>
          {msg && <p className="mb-4 text-center text-sm font-bold text-coral">{msg}</p>}
          <div className="grid w-64 grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button key={d} onClick={() => press(d)} className="h-16 rounded-2xl bg-white text-2xl font-extrabold shadow-sm ring-1 ring-black/5 active:bg-sea-light">
                {d}
              </button>
            ))}
            <button onClick={() => { setWho(null); setPin(""); setFirstPin(null); setMsg(null); }} className="h-16 rounded-2xl text-sm font-bold text-ink/50">
              Retour
            </button>
            <button onClick={() => press("0")} className="h-16 rounded-2xl bg-white text-2xl font-extrabold shadow-sm ring-1 ring-black/5 active:bg-sea-light">
              0
            </button>
            <button onClick={() => setPin(pin.slice(0, -1))} className="h-16 rounded-2xl text-2xl text-ink/50" aria-label="Effacer">
              ⌫
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
