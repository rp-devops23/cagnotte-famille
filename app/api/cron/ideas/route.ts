import { NextResponse } from "next/server";
import { generateIdeas } from "@/lib/ideas";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Appelé par Vercel Cron une fois par mois (voir vercel.json).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  try {
    const result = await generateIdeas("auto", null);
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Échec de la génération" }, { status: 500 });
  }
}
