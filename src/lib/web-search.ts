import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pesquisa na internet pelo OEM de um cadastro do vendedor (Claude + busca na web)
 * e grava a pesquisa + até 10 páginas encontradas nas tabelas vendor_request_web_*.
 */

const MODEL = "claude-opus-5-5";
const MAX_RESULTS = 10;
// preços da API (US$ por milhão de tokens / por mil buscas) para estimar o custo de cada pesquisa
const PRICE_INPUT = 4 / 1e6;
const PRICE_OUTPUT = 20 / 1e6;
const PRICE_SEARCH = 10 / 1000;

export const webSearchConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

const Result = z.object({
  url: z.string(),
  title: z.string(),
  snippet: z.string().describe("trecho da página que fala do produto, em português"),
  relevance: z.enum(["exato", "provavel", "incerto"]),
  descricao: z.string().nullable(),
  marca: z.string().nullable(),
  aplicacao: z.string().nullable().describe("máquinas, modelos ou motores em que a peça é usada"),
  equivalentes: z.array(z.string()).describe("outros códigos da mesma peça citados na página"),
  preco: z.number().nullable(),
  moeda: z.string().nullable().describe("código ISO, ex.: BRL, USD"),
  foto: z.string().nullable().describe("URL de imagem do produto, se houver"),
});
const Output = z.object({
  resumo: z.string().describe("resumo em português do que foi encontrado sobre o OEM"),
  resultados: z.array(Result),
});
type Output = z.infer<typeof Output>;

const SYSTEM = `Você pesquisa peças e produtos pelo código OEM para uma empresa brasileira de peças.
Use a busca na web para encontrar páginas que tratem do código informado: catálogos de fabricantes, distribuidores, lojas, marketplaces e listas de equivalência.
Considere variações de escrita do código (com ou sem hífen, espaços ou pontos).
Devolva no máximo ${MAX_RESULTS} páginas, as mais úteis primeiro, só com URLs que você realmente encontrou na busca.
Para cada página, preencha apenas o que estiver na página; use null (ou lista vazia) quando o dado não aparecer. Não invente.
relevance: "exato" se a página cita exatamente este código; "provavel" se cita uma variação ou equivalente claro; "incerto" nos demais casos.
Escreva resumo e trechos em português.`;

function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function searchOem(oem: string, context: string): Promise<{ output: Output; costUsd: number }> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: `Código OEM: ${oem}\n${context}`.trim() },
  ];
  let cost = 0;

  for (let turn = 0; turn < 5; turn++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: zodOutputFormat(Output) },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 }],
      messages,
    });
    const u = response.usage;
    cost +=
      u.input_tokens * PRICE_INPUT +
      u.output_tokens * PRICE_OUTPUT +
      (u.server_tool_use?.web_search_requests ?? 0) * PRICE_SEARCH;

    if (response.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: response.content });
      continue;
    }
    if (response.stop_reason === "refusal") throw new Error("A pesquisa foi recusada pelo serviço de IA.");
    if (response.stop_reason === "max_tokens") throw new Error("A resposta da pesquisa ficou longa demais.");

    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const output = Output.parse(JSON.parse(text));
    return { output, costUsd: cost };
  }
  throw new Error("A pesquisa não terminou a tempo.");
}

/**
 * Cria a pesquisa (status "buscando"), consulta a web e grava os resultados.
 * Nunca lança erro: falhas ficam registradas na própria pesquisa.
 */
export async function runWebSearch(
  supabase: SupabaseClient,
  req: { id: string; oem: string; description?: string | null; brand?: string | null; application?: string | null },
) {
  const { data: search, error } = await supabase
    .from("vendor_request_web_searches")
    .insert({ request_id: req.id, oem: req.oem, status: webSearchConfigured() ? "buscando" : "erro",
      ...(webSearchConfigured() ? {} : { error_message: "Pesquisa na internet não configurada (falta a chave ANTHROPIC_API_KEY).", finished_at: new Date().toISOString() }) })
    .select("id")
    .single();
  if (error || !search) {
    console.error("[web-search] não criou a pesquisa", error);
    return;
  }
  if (!webSearchConfigured()) return;

  const context = [
    req.description && `Descrição informada pelo vendedor: ${req.description}`,
    req.brand && `Marca informada: ${req.brand}`,
    req.application && `Aplicação informada: ${req.application}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const { output, costUsd } = await searchOem(req.oem, context);
    const rows = output.resultados.slice(0, MAX_RESULTS).map((r, i) => ({
      search_id: search.id,
      position: i,
      url: r.url,
      site: siteOf(r.url),
      title: r.title,
      snippet: r.snippet,
      relevance: r.relevance,
      data: {
        descricao: r.descricao,
        marca: r.marca,
        aplicacao: r.aplicacao,
        equivalentes: r.equivalentes,
        preco: r.preco,
        moeda: r.moeda,
        foto: r.foto,
      },
    }));
    if (rows.length) {
      const { error: insErr } = await supabase.from("vendor_request_web_results").insert(rows);
      if (insErr) throw new Error(insErr.message);
    }
    await supabase
      .from("vendor_request_web_searches")
      .update({
        status: rows.length ? "concluida" : "sem_resultado",
        summary: output.resumo,
        cost_usd: Number(costUsd.toFixed(4)),
        finished_at: new Date().toISOString(),
      })
      .eq("id", search.id);
  } catch (e) {
    console.error("[web-search]", e);
    const message =
      e instanceof Anthropic.AuthenticationError
        ? "Chave da API inválida."
        : e instanceof Anthropic.RateLimitError
          ? "Limite de uso da API atingido; tente de novo mais tarde."
          : e instanceof Error
            ? e.message
            : String(e);
    await supabase
      .from("vendor_request_web_searches")
      .update({ status: "erro", error_message: message.slice(0, 500), finished_at: new Date().toISOString() })
      .eq("id", search.id);
  }
}

export const WEB_STATUS = {
  buscando: { label: "Buscando…", tone: "blue" },
  concluida: { label: "Concluída", tone: "green" },
  sem_resultado: { label: "Nada encontrado", tone: "gray" },
  erro: { label: "Erro", tone: "red" },
} as const;

export const RELEVANCE = {
  exato: { label: "Código exato", tone: "green" },
  provavel: { label: "Provável", tone: "amber" },
  incerto: { label: "Incerto", tone: "gray" },
} as const;

export type WebResult = {
  id: string;
  url: string;
  site: string | null;
  title: string | null;
  snippet: string | null;
  relevance: keyof typeof RELEVANCE;
  position: number;
  data: {
    descricao?: string | null;
    marca?: string | null;
    aplicacao?: string | null;
    equivalentes?: string[];
    preco?: number | null;
    moeda?: string | null;
    foto?: string | null;
  };
};
export type WebSearch = {
  id: string;
  request_id: string;
  status: keyof typeof WEB_STATUS;
  summary: string | null;
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
  results: WebResult[];
};
export const WEB_SEARCH_SELECT =
  "id, request_id, status, summary, error_message, created_at, finished_at, results:vendor_request_web_results(id, url, site, title, snippet, relevance, data, position)";
