export type Member = {
  id: number;
  name: string;
  is_adult: boolean;
  birth_year: number | null;
  emoji: string;
  is_admin: boolean;
  has_pin?: boolean;
};

export type Tx = {
  id: number;
  kind: "depot" | "retrait";
  member_id: number | null;
  amount_cents: number;
  occasion: string | null;
  note: string | null;
  tx_date: string;
  created_by: number | null;
  created_at: string;
};

export type Goal = { amountCents: number; label: string };

export type Idea = {
  id: number;
  batch_id: number;
  title: string;
  destination: string;
  emoji: string | null;
  summary: string;
  duration: string | null;
  best_period: string | null;
  transport: string | null;
  accommodation: string | null;
  total_estimate_cents: number | null;
  budget_detail: string | null;
  kids_notes: string | null;
  sources: { title: string; url: string }[];
};

export type Batch = { id: number; trigger: string; balance_cents: number; travellers: string; intro: string | null; created_at: string };
export type Vote = { idea_id: number; member_id: number; value: 1 | -1 };
export type Comment = { id: number; idea_id: number; member_id: number | null; body: string; created_at: string };

export function euros(cents: number, opts: { decimals?: boolean } = {}) {
  return new Intl.NumberFormat("fr-BE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: opts.decimals === false ? 0 : 2,
    maximumFractionDigits: opts.decimals === false ? 0 : 2,
  }).format(cents / 100);
}

export function dateFr(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("fr-BE", opts);
}

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Erreur inattendue.");
  return data as T;
}

export const OCCASIONS = ["Anniversaire", "Noël", "Saint-Nicolas", "Fête des mères", "Fête des pères", "Pâques", "Versement libre"];
