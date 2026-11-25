import { NextResponse } from "next/server";
import { handle } from "@/lib/auth";
import { listMembers } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public : liste des prénoms pour l'écran de connexion (aucun montant).
export const GET = handle(async () => {
  return NextResponse.json({ members: await listMembers() });
});
