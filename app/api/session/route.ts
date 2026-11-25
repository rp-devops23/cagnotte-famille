import { NextResponse } from "next/server";
import { checkPin, createSession, currentMember, destroySession, handle, hashPin, HttpError, readJson } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  return NextResponse.json({ member: await currentMember() });
});

// Connexion avec un code à 4 chiffres. Si le membre n'a pas encore de code, il le choisit.
export const POST = handle(async (req: Request) => {
  const { memberId, pin, newPin } = await readJson<{ memberId: number; pin?: string; newPin?: string }>(req);
  const s = await db();
  const [m] = await s<{ id: number; pin_hash: string | null; is_adult: boolean; failed_attempts: number; locked_until: Date | null }[]>`
    select id, pin_hash, is_adult, failed_attempts, locked_until from members where id = ${Number(memberId)}`;
  if (!m || !m.is_adult) throw new HttpError(404, "Membre inconnu.");

  if (!m.pin_hash) {
    if (!/^\d{4}$/.test(newPin ?? "")) throw new HttpError(400, "Choisis un code de 4 chiffres.");
    await s`update members set pin_hash = ${hashPin(newPin!)}, failed_attempts = 0, locked_until = null where id = ${m.id}`;
    await createSession(m.id);
    return NextResponse.json({ ok: true, created: true });
  }

  if (m.locked_until && m.locked_until > new Date()) {
    throw new HttpError(429, "Trop d'essais. Réessaie dans quelques minutes.");
  }
  if (!/^\d{4}$/.test(pin ?? "") || !checkPin(pin!, m.pin_hash)) {
    const fails = m.failed_attempts + 1;
    await s`
      update members set failed_attempts = ${fails >= 5 ? 0 : fails},
        locked_until = ${fails >= 5 ? new Date(Date.now() + 5 * 60_000) : null}
      where id = ${m.id}`;
    throw new HttpError(401, fails >= 5 ? "Trop d'essais. Réessaie dans 5 minutes." : "Code incorrect.");
  }
  await s`update members set failed_attempts = 0, locked_until = null where id = ${m.id}`;
  await createSession(m.id);
  return NextResponse.json({ ok: true });
});

export const DELETE = handle(async () => {
  await destroySession();
  return NextResponse.json({ ok: true });
});
