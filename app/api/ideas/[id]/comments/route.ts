import { NextResponse } from "next/server";
import { handle, HttpError, readJson, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request, ctx: RouteContext<"/api/ideas/[id]/comments">) => {
  const me = await requireMember();
  const ideaId = Number((await ctx.params).id);
  const { body } = await readJson<{ body: string }>(req);
  const text = String(body ?? "").trim().slice(0, 500);
  if (!text) throw new HttpError(400, "Message vide.");
  const s = await db();
  await s`insert into comments (idea_id, member_id, body) values (${ideaId}, ${me.id}, ${text})`;
  return NextResponse.json({ ok: true });
});
