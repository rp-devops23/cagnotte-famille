import { NextResponse } from "next/server";
import { handle, HttpError, readJson, requireAdmin, requireMember } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/db";

export const dynamic = "force-dynamic";

const DEFAULT_GOAL = { amountCents: 500000, label: "Notre premier voyage en famille" };

export const GET = handle(async () => {
  await requireMember();
  return NextResponse.json({ goal: await getSetting("goal", DEFAULT_GOAL) });
});

export const PUT = handle(async (req: Request) => {
  await requireAdmin();
  const b = await readJson<{ amount: number; label: string }>(req);
  const cents = Math.round(Number(b.amount) * 100);
  if (!Number.isFinite(cents) || cents <= 0) throw new HttpError(400, "Montant invalide.");
  const label = String(b.label ?? "").trim().slice(0, 80) || DEFAULT_GOAL.label;
  await setSetting("goal", { amountCents: cents, label });
  return NextResponse.json({ ok: true });
});
