import { NextResponse } from "next/server";
import { handle, HttpError, readJson, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Admin : réinitialiser le code d'un membre, ou corriger l'année de naissance d'un enfant.
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/members/[id]">) => {
  await requireAdmin();
  const id = Number((await ctx.params).id);
  const body = await readJson<{ resetPin?: boolean; birthYear?: number | null; emoji?: string }>(req);
  const s = await db();
  if (body.resetPin) await s`update members set pin_hash = null, failed_attempts = 0, locked_until = null where id = ${id}`;
  if (body.birthYear !== undefined) {
    const y = body.birthYear === null ? null : Number(body.birthYear);
    if (y !== null && (y < 1900 || y > new Date().getFullYear())) throw new HttpError(400, "Année invalide.");
    await s`update members set birth_year = ${y} where id = ${id}`;
  }
  if (body.emoji) await s`update members set emoji = ${body.emoji.slice(0, 8)} where id = ${id}`;
  return NextResponse.json({ ok: true });
});
