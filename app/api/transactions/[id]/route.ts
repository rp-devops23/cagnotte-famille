import { NextResponse } from "next/server";
import { handle, HttpError, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Supprimer : l'auteur de la ligne ou l'admin.
export const DELETE = handle(async (_req: Request, ctx: RouteContext<"/api/transactions/[id]">) => {
  const me = await requireMember();
  const id = Number((await ctx.params).id);
  const s = await db();
  const [t] = await s<{ created_by: number | null }[]>`select created_by from transactions where id = ${id}`;
  if (!t) throw new HttpError(404, "Introuvable.");
  if (!me.is_admin && t.created_by !== me.id) throw new HttpError(403, "Seul l'auteur ou l'admin peut supprimer.");
  await s`delete from transactions where id = ${id}`;
  return NextResponse.json({ ok: true });
});
