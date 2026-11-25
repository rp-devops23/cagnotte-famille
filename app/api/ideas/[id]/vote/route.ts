import { NextResponse } from "next/server";
import { handle, HttpError, readJson, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// value : 1 (j'aime), -1 (j'aime pas), 0 (retirer mon vote)
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/ideas/[id]/vote">) => {
  const me = await requireMember();
  const ideaId = Number((await ctx.params).id);
  const { value } = await readJson<{ value: number }>(req);
  if (![1, -1, 0].includes(value)) throw new HttpError(400, "Vote invalide.");
  const s = await db();
  if (value === 0) {
    await s`delete from votes where idea_id = ${ideaId} and member_id = ${me.id}`;
  } else {
    await s`
      insert into votes (idea_id, member_id, value) values (${ideaId}, ${me.id}, ${value})
      on conflict (idea_id, member_id) do update set value = excluded.value, created_at = now()`;
  }
  return NextResponse.json({ ok: true });
});
