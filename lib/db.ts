import postgres from "postgres";

const url = process.env.DATABASE_URL;

declare global {
  // eslint-disable-next-line no-var
  var __sql: postgres.Sql | undefined;
  // eslint-disable-next-line no-var
  var __schemaReady: Promise<void> | undefined;
}

function makeClient() {
  if (!url) throw new Error("DATABASE_URL manquant");
  const local = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, {
    ssl: local ? false : "require",
    max: 3,
    prepare: false, // compatible avec les poolers (Neon, Supabase)
    idle_timeout: 20,
  });
}

export function sql() {
  if (!globalThis.__sql) globalThis.__sql = makeClient();
  return globalThis.__sql;
}

// Membres de départ (créés une seule fois, si la table est vide)
const SEED_MEMBERS: { name: string; adult: boolean; birthYear?: number; admin?: boolean; emoji: string }[] = [
  { name: "Ricky", adult: true, admin: true, emoji: "🧭" },
  { name: "Maëlle", adult: true, emoji: "🌸" },
  { name: "Conrad", adult: true, emoji: "⛰️" },
  { name: "Caroline", adult: true, emoji: "🌻" },
  { name: "Jason", adult: true, emoji: "🏄" },
  { name: "Leana", adult: false, birthYear: 2020, emoji: "🦄" },
  { name: "Thibault", adult: false, birthYear: 2024, emoji: "🐻" },
  { name: "Emilia", adult: false, birthYear: 2025, emoji: "🐣" },
];

async function migrate() {
  const db = sql();
  await db.unsafe(`
    create table if not exists members (
      id serial primary key,
      name text not null unique,
      is_adult boolean not null default true,
      birth_year int,
      emoji text not null default '🙂',
      is_admin boolean not null default false,
      pin_hash text,
      failed_attempts int not null default 0,
      locked_until timestamptz,
      created_at timestamptz not null default now()
    );
    create table if not exists transactions (
      id serial primary key,
      kind text not null check (kind in ('depot','retrait')),
      member_id int references members(id) on delete set null,
      amount_cents int not null check (amount_cents > 0),
      occasion text,
      note text,
      tx_date date not null default current_date,
      created_by int references members(id) on delete set null,
      created_at timestamptz not null default now()
    );
    create table if not exists settings (
      key text primary key,
      value jsonb not null
    );
    create table if not exists idea_batches (
      id serial primary key,
      trigger text not null,
      balance_cents int not null,
      travellers text not null,
      intro text,
      created_by int references members(id) on delete set null,
      created_at timestamptz not null default now()
    );
    create table if not exists ideas (
      id serial primary key,
      batch_id int not null references idea_batches(id) on delete cascade,
      title text not null,
      destination text not null,
      emoji text,
      summary text not null,
      duration text,
      best_period text,
      transport text,
      accommodation text,
      total_estimate_cents int,
      budget_detail text,
      kids_notes text,
      sources jsonb not null default '[]'::jsonb,
      created_at timestamptz not null default now()
    );
    create table if not exists votes (
      idea_id int not null references ideas(id) on delete cascade,
      member_id int not null references members(id) on delete cascade,
      value smallint not null check (value in (-1, 1)),
      created_at timestamptz not null default now(),
      primary key (idea_id, member_id)
    );
    create table if not exists comments (
      id serial primary key,
      idea_id int not null references ideas(id) on delete cascade,
      member_id int references members(id) on delete set null,
      body text not null,
      created_at timestamptz not null default now()
    );
  `);

  const [{ count }] = await db<{ count: number }[]>`select count(*)::int as count from members`;
  if (count === 0) {
    for (const m of SEED_MEMBERS) {
      await db`
        insert into members (name, is_adult, birth_year, emoji, is_admin)
        values (${m.name}, ${m.adult}, ${m.birthYear ?? null}, ${m.emoji}, ${m.admin ?? false})
        on conflict (name) do nothing`;
    }
  }
  await db`
    insert into settings (key, value) values
      ('goal', ${db.json({ amountCents: 500000, label: "Notre premier voyage en famille" })}),
      ('departure', ${db.json({ cities: "Ottignies et Wavre (Belgique), Kayl (Luxembourg)" })})
    on conflict (key) do nothing`;
}

/** Crée les tables au premier appel (idempotent). */
export async function db() {
  if (!globalThis.__schemaReady) {
    globalThis.__schemaReady = migrate().catch((e) => {
      globalThis.__schemaReady = undefined;
      throw e;
    });
  }
  await globalThis.__schemaReady;
  return sql();
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db();
  const rows = await s<{ value: T }[]>`select value from settings where key = ${key}`;
  return rows[0]?.value ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  const s = await db();
  await s`
    insert into settings (key, value) values (${key}, ${s.json(value as postgres.JSONValue)})
    on conflict (key) do update set value = excluded.value`;
}

export async function getBalanceCents(): Promise<number> {
  const s = await db();
  const [row] = await s<{ balance: number }[]>`
    select coalesce(sum(case when kind = 'depot' then amount_cents else -amount_cents end), 0)::int as balance
    from transactions`;
  return row.balance;
}

export type Member = {
  id: number;
  name: string;
  is_adult: boolean;
  birth_year: number | null;
  emoji: string;
  is_admin: boolean;
};

export async function listMembers(): Promise<(Member & { has_pin: boolean })[]> {
  const s = await db();
  return s`
    select id, name, is_adult, birth_year, emoji, is_admin, (pin_hash is not null) as has_pin
    from members order by is_adult desc, id`;
}

/** Âge approximatif à partir de l'année de naissance. */
export function ageOf(m: { birth_year: number | null }): number | null {
  if (!m.birth_year) return null;
  return new Date().getFullYear() - m.birth_year;
}
