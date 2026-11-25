import { NextResponse } from "next/server";
import { handle, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireMember();
  const s = await db();
  const batches = await s`
    select id, trigger, balance_cents, travellers, intro, created_at from idea_batches
    order by created_at desc limit 24`;
  const ids = batches.map((b) => b.id as number);
  const ideas = ids.length
    ? await s`select * from ideas where batch_id in ${s(ids)} order by id`
    : [];
  const ideaIds = ideas.map((i) => i.id as number);
  const votes = ideaIds.length
    ? await s`select idea_id, member_id, value from votes where idea_id in ${s(ideaIds)}`
    : [];
  const comments = ideaIds.length
    ? await s`select id, idea_id, member_id, body, created_at from comments where idea_id in ${s(ideaIds)} order by created_at`
    : [];
  return NextResponse.json({ batches, ideas, votes, comments });
});
