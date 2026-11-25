import { NextResponse } from "next/server";
import { handle, HttpError, readJson, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireMember();
  const s = await db();
  const transactions = await s`
    select t.id, t.kind, t.member_id, t.amount_cents, t.occasion, t.note,
           to_char(t.tx_date, 'YYYY-MM-DD') as tx_date, t.created_by, t.created_at
    from transactions t order by t.tx_date desc, t.id desc`;
  return NextResponse.json({ transactions });
});

export const POST = handle(async (req: Request) => {
  const me = await requireMember();
  const b = await readJson<{ kind: string; memberId?: number | null; amount: number; occasion?: string; note?: string; date?: string }>(req);
  if (b.kind !== "depot" && b.kind !== "retrait") throw new HttpError(400, "Type invalide.");
  const cents = Math.round(Number(b.amount) * 100);
  if (!Number.isFinite(cents) || cents <= 0 || cents > 10_000_000) throw new HttpError(400, "Montant invalide.");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date ?? "") ? b.date! : new Date().toISOString().slice(0, 10);
  const s = await db();
  let memberId: number | null = null;
  if (b.kind === "depot") {
    memberId = Number(b.memberId ?? me.id);
    const ok = await s`select 1 from members where id = ${memberId} and is_adult`;
    if (!ok.length) throw new HttpError(400, "Membre inconnu.");
  }
  const occasion = (b.occasion ?? "").trim().slice(0, 80) || null;
  const note = (b.note ?? "").trim().slice(0, 300) || null;
  if (b.kind === "retrait" && !note && !occasion) throw new HttpError(400, "Indique la raison du retrait.");
  await s`
    insert into transactions (kind, member_id, amount_cents, occasion, note, tx_date, created_by)
    values (${b.kind}, ${memberId}, ${cents}, ${occasion}, ${note}, ${date}, ${me.id})`;
  return NextResponse.json({ ok: true });
});
