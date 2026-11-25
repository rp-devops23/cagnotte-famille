import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { ageOf, db, getBalanceCents, getSetting, listMembers } from "./db";

const MODEL = "claude-opus-5-5";

const IdeaSchema = z.object({
  title: z.string().describe("Titre accrocheur, en français"),
  destination: z.string().describe("Lieu et pays"),
  emoji: z.string().describe("Un seul emoji qui représente le voyage"),
  summary: z.string().describe("3 à 4 phrases qui donnent envie"),
  duration: z.string().describe("Ex. : « 4 jours / 3 nuits »"),
  best_period: z.string().describe("Période conseillée"),
  transport: z.string().describe("Comment s'y rendre depuis Ottignies/Wavre et Kayl, avec prix estimé"),
  accommodation: z.string().describe("Type d'hébergement trouvé, avec prix estimé"),
  total_estimate_eur: z.number().describe("Coût total estimé pour tout le groupe, en euros"),
  budget_detail: z.string().describe("Détail du budget : transport, logement, repas, activités"),
  kids_notes: z.string().describe("Ce qui est prévu pour les enfants (âges donnés)"),
  sources: z
    .array(z.object({ title: z.string(), url: z.string() }))
    .describe("Liens réels consultés pendant la recherche (repris tels quels)"),
});

const BatchSchema = z.object({
  intro: z.string().describe("Une phrase d'introduction chaleureuse pour la famille"),
  ideas: z.array(IdeaSchema),
});

export type GenerateResult = { batchId: number; count: number };

function euros(cents: number) {
  return new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

async function buildContext() {
  const s = await db();
  const members = await listMembers();
  const adults = members.filter((m) => m.is_adult);
  const kids = members.filter((m) => !m.is_adult);
  const travellers =
    `${adults.length} adultes et ${kids.length} enfants` +
    (kids.length ? ` (${kids.map((k) => `${k.name}, ${ageOf(k) ?? "?"} an(s)`).join(" ; ")})` : "");
  const balance = await getBalanceCents();
  const departure = await getSetting("departure", { cities: "Belgique et Luxembourg" });

  // Avis de la famille sur les idées précédentes, pour affiner les suivantes
  const past = await s<{ title: string; destination: string; score: number; likes: number; dislikes: number }[]>`
    select i.title, i.destination,
           coalesce(sum(v.value), 0)::int as score,
           count(*) filter (where v.value = 1)::int as likes,
           count(*) filter (where v.value = -1)::int as dislikes
    from ideas i left join votes v on v.idea_id = i.id
    group by i.id order by i.created_at desc limit 30`;
  const comments = await s<{ destination: string; body: string; name: string }[]>`
    select i.destination, c.body, m.name from comments c
    join ideas i on i.id = c.idea_id left join members m on m.id = c.member_id
    order by c.created_at desc limit 30`;

  return { travellers, balance, departure: departure.cities, past, comments };
}

/** Recherche web + structuration des idées. Enregistre un nouveau lot en base. */
export async function generateIdeas(trigger: "auto" | "manuel", createdBy: number | null): Promise<GenerateResult> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY manquant");
  const client = new Anthropic();
  const ctx = await buildContext();
  const today = new Date().toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });

  const history = ctx.past.length
    ? ctx.past
        .map((p) => `- ${p.title} (${p.destination}) : ${p.likes} 👍 / ${p.dislikes} 👎`)
        .join("\n")
    : "Aucune idée proposée pour l'instant.";
  const remarks = ctx.comments.length
    ? ctx.comments.map((c) => `- ${c.name ?? "?"} sur ${c.destination} : « ${c.body} »`).join("\n")
    : "Aucun commentaire.";

  const researchPrompt = `Nous sommes le ${today}. Une famille met de l'argent de côté sur un compte commun pour partir en voyage ensemble.

Solde actuel de la cagnotte : ${euros(ctx.balance)}.
Voyageurs : ${ctx.travellers}.
Départ depuis : ${ctx.departure}.

Ta mission : trouver 3 idées de voyage concrètes et différentes que ce groupe peut payer avec ce solde (tout compris : transport, logement, repas, activités). Si le solde est trop faible pour un vrai voyage, propose ce qui est faisable (une journée, un week-end proche) et indique combien il faudrait pour une idée plus ambitieuse.

Fais de vraies recherches sur le web, notamment sur les grands sites de voyage (Booking.com, Airbnb, Expedia, lastminute, TUI, Center Parcs, Pierre & Vacances, Sunweb, Ryanair, Brussels Airlines, SNCB/Eurostar, Flixbus…) pour estimer des prix réalistes et actuels pour ce nombre de personnes. Varie les styles (nature, mer, ville, parc) et les distances. Pense aux jeunes enfants (trajets, sécurité, activités).

Tiens compte des avis de la famille sur les idées précédentes : propose des choses dans l'esprit de ce qu'ils ont aimé, évite ce qu'ils n'ont pas aimé, et ne répète pas une destination déjà proposée.
Idées précédentes et votes :
${history}

Commentaires de la famille :
${remarks}

Rédige tes résultats en français. Pour chaque idée, donne : destination, durée, période conseillée, transport, hébergement, budget détaillé et total estimé, ce qui est prévu pour les enfants, et les URL exactes des pages consultées. Les prix sont des estimations : dis-le simplement.`;

  const tools: Anthropic.Beta.BetaToolUnion[] = [
    {
      type: "web_search_20260209",
      name: "web_search",
      max_uses: 10,
      user_location: { type: "approximate", country: "BE", city: "Wavre", timezone: "Europe/Brussels" },
    },
  ];

  // 1) Recherche sur le web
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: researchPrompt }];
  let research: Anthropic.Beta.BetaMessage | undefined;
  for (let i = 0; i < 5; i++) {
    research = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      tools,
      messages,
    });
    if (research.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: research.content });
  }
  if (!research || research.stop_reason === "refusal") throw new Error("La recherche n'a pas abouti.");

  // Toutes les réponses (y compris les tours repris après pause_turn)
  const allBlocks = [
    ...messages.filter((m) => m.role === "assistant").flatMap((m) => m.content as Anthropic.Beta.BetaContentBlock[]),
    ...research.content,
  ];
  const notes = allBlocks
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const seen = new Map<string, string>();
  for (const b of allBlocks) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content) if (r.type === "web_search_result") seen.set(r.url, r.title);
    }
    if (b.type === "text") {
      for (const c of b.citations ?? []) {
        if (c.type === "web_search_result_location") seen.set(c.url, c.title ?? c.url);
      }
    }
  }
  if (!notes.trim()) throw new Error("La recherche n'a renvoyé aucun texte.");

  // 2) Mise en forme structurée
  const structured = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(BatchSchema) },
    messages: [
      {
        role: "user",
        content: `Voici des notes de recherche sur des idées de voyage pour une famille (${ctx.travellers}, budget ${euros(
          ctx.balance,
        )}). Transforme-les en 3 idées structurées, en français, sans rien inventer. Pour les sources, n'utilise que des URL présentes dans les notes ou dans la liste des pages consultées.

<notes>
${notes}
</notes>

<pages_consultees>
${[...seen].map(([url, title]) => `- ${title} — ${url}`).join("\n")}
</pages_consultees>`,
      },
    ],
  });
  const parsed = structured.parsed_output;
  if (!parsed || parsed.ideas.length === 0) throw new Error("Impossible de lire les idées générées.");

  const knownUrls = new Set([...seen.keys()]);
  const s = await db();
  const [batch] = await s<{ id: number }[]>`
    insert into idea_batches (trigger, balance_cents, travellers, intro, created_by)
    values (${trigger}, ${ctx.balance}, ${ctx.travellers}, ${parsed.intro}, ${createdBy})
    returning id`;
  for (const idea of parsed.ideas.slice(0, 5)) {
    const sources = idea.sources
      .filter((src) => /^https?:\/\//.test(src.url) && (knownUrls.size === 0 || knownUrls.has(src.url) || notes.includes(src.url)))
      .slice(0, 6);
    await s`
      insert into ideas (batch_id, title, destination, emoji, summary, duration, best_period, transport,
                         accommodation, total_estimate_cents, budget_detail, kids_notes, sources)
      values (${batch.id}, ${idea.title}, ${idea.destination}, ${idea.emoji}, ${idea.summary}, ${idea.duration},
              ${idea.best_period}, ${idea.transport}, ${idea.accommodation},
              ${Math.round(idea.total_estimate_eur * 100)}, ${idea.budget_detail}, ${idea.kids_notes},
              ${s.json(sources)})`;
  }
  return { batchId: batch.id, count: Math.min(parsed.ideas.length, 5) };
}
