import { NextResponse } from "next/server";
import { handle, HttpError, requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateIdeas } from "@/lib/ideas";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Génération à la demande, limitée pour maîtriser le coût de l'API.
export const POST = handle(async () => {
  const me = await requireMember();
  const s = await db();
  const [last] = await s<{ created_at: Date }[]>`
    select created_at from idea_batches where trigger = 'manuel' order by created_at desc limit 1`;
  const waitHours = 12;
  if (!me.is_admin && last && Date.now() - last.created_at.getTime() < waitHours * 3600_000) {
    throw new HttpError(429, `Des idées ont déjà été demandées il y a peu. Réessaie dans quelques heures.`);
  }
  try {
    const result = await generateIdeas("manuel", me.id);
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    throw new HttpError(502, "La recherche d'idées a échoué. Réessaie plus tard.");
  }
});
