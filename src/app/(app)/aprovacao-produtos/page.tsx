import clsx from "clsx";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Badge, btn, Card, Empty, Input, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import {
  PRICE_FIELDS,
  VENDOR_REQUEST_SELECT,
  VENDOR_STATUS,
  personName,
  type VendorRequest,
  type VendorRequestStatus,
} from "@/lib/vendor-requests";
import { WEB_SEARCH_SELECT, type WebSearch } from "@/lib/web-search";
import { reviewVendorRequest } from "./actions";
import { WebResults } from "./web-results";

export const metadata = { title: "Aprovação de produtos" };
// "Pesquisar novamente" roda a pesquisa na internet depois de responder, na mesma função
export const maxDuration = 300;

const TABS: { key: VendorRequestStatus | "todos"; label: string }[] = [
  { key: "pendente", label: "Pendentes" },
  { key: "aprovado", label: "Aprovados" },
  { key: "reprovado", label: "Reprovados" },
  { key: "todos", label: "Todos" },
];

export default async function AprovacaoProdutos({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status: st, q = "" } = await searchParams;
  const { supabase, can } = await requireMember();
  if (!can.approve) redirect("/vendedor");
  const status = TABS.some((t) => t.key === st) ? (st as VendorRequestStatus | "todos") : "pendente";

  let query = supabase
    .from("vendor_product_requests")
    .select(VENDOR_REQUEST_SELECT)
    .order("request_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (status !== "todos") query = query.eq("status", status);
  const term = q.trim().replace(/[%,()*]/g, " ");
  if (term) {
    query = query.or(
      ["oem", "description", "brand", "contact", "application", "similar_product_pa"]
        .map((c) => `${c}.ilike.%${term}%`)
        .join(","),
    );
  }
  const [{ data, error }, { data: all }] = await Promise.all([
    query.overrideTypes<VendorRequest[], { merge: false }>(),
    supabase.from("vendor_product_requests").select("status"),
  ]);
  const rows = data ?? [];
  // pesquisas na internet dos cadastros listados (mais recente primeiro)
  const { data: searches } = rows.length
    ? await supabase
        .from("vendor_request_web_searches")
        .select(WEB_SEARCH_SELECT)
        .in("request_id", rows.map((r) => r.id))
        .order("created_at", { ascending: false })
        .overrideTypes<WebSearch[], { merge: false }>()
    : { data: [] as WebSearch[] };
  const searchesOf = (id: string) => (searches ?? []).filter((x) => x.request_id === id);
  const count = (k: string) => (k === "todos" ? all?.length ?? 0 : all?.filter((r) => r.status === k).length ?? 0);
  const href = (k: string) => `/aprovacao-produtos?status=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHeader title="Aprovação de produtos" subtitle="Produtos cadastrados pelos vendedores" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-1 rounded-lg border border-line bg-panel p-1 text-sm">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={href(t.key)}
              aria-current={status === t.key ? "page" : undefined}
              className={clsx(
                "rounded-md px-3 py-1.5",
                status === t.key ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-soft hover:bg-surface hover:text-ink",
              )}
            >
              {t.label} <span className="text-ink-faint">({count(t.key)})</span>
            </Link>
          ))}
        </nav>
        <form className="flex gap-2" method="get">
          <input type="hidden" name="status" value={status} />
          <Input name="q" defaultValue={q} placeholder="Buscar OEM, descrição, marca, contato…" className="w-72" />
          <button className={btn("secondary")}>Buscar</button>
        </form>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error.message}
        </p>
      )}

      {!rows.length ? (
        <Card>
          <Empty>Nada por aqui.</Empty>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((r) => (
            <Card
              key={r.id}
              title={
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono">{r.oem}</span>
                  <Badge tone={VENDOR_STATUS[r.status].tone}>{VENDOR_STATUS[r.status].label}</Badge>
                  <span className="font-normal text-ink-soft">{r.description}</span>
                </span>
              }
              actions={
                <span className="text-xs text-ink-soft">
                  {fmtDate(r.request_date)} · Vendedor: <span className="text-ink">{personName(r.seller)}</span>
                </span>
              }
            >
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <Item label="Quantidade" value={fmtNum(r.quantity)} />
                <Item label="Cliente" value={r.customer?.name} />
                <Item label="Contato" value={r.contact} />
                <Item label="Marca" value={r.brand} />
                <Item label="Segmento" value={r.segment?.name} />
                <Item label="Produto Similar (PA)" value={r.similar_product_pa} />
                <Item label="Aplicação" value={r.application} className="sm:col-span-2" />
              </dl>

              <div className="mt-4 grid gap-3 rounded-md bg-surface p-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
                {PRICE_FIELDS.map(([key, label]) => (
                  <div key={key}>
                    <div className="text-xs text-ink-soft">{label.replace("Preço - ", "")}</div>
                    <div className="font-medium tabular-nums text-ink">{fmtMoney(r[key])}</div>
                  </div>
                ))}
              </div>

              {r.notes && (
                <p className="mt-3 whitespace-pre-wrap text-sm text-ink">
                  <span className="font-medium text-ink-soft">Observação: </span>
                  {r.notes}
                </p>
              )}

              <WebResults requestId={r.id} search={searchesOf(r.id)[0]} total={searchesOf(r.id).length} />

              <div className="mt-4 border-t border-line pt-4">
                {r.status === "pendente" ? (
                  <ActionForm action={reviewVendorRequest}>
                    <input type="hidden" name="id" value={r.id} />
                    <div className="flex flex-wrap items-center gap-2">
                      <Input name="review_notes" placeholder="Comentário da análise (opcional)" className="min-w-64 flex-1" />
                      <button
                        name="status"
                        value="aprovado"
                        className={clsx(btn("primary"), "bg-emerald-700 hover:bg-emerald-800")}
                      >
                        Aprovar
                      </button>
                      <button name="status" value="reprovado" className={clsx(btn("primary"), "bg-red-700 hover:bg-red-800")}>
                        Reprovar
                      </button>
                    </div>
                  </ActionForm>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
                    <span>
                      {VENDOR_STATUS[r.status].label} por {personName(r.reviewer)} em {fmtDate(r.reviewed_at, true)}
                      {r.review_notes && (
                        <>
                          {" "}
                          — <em>“{r.review_notes}”</em>
                        </>
                      )}
                    </span>
                    <ActionForm action={reviewVendorRequest}>
                      <input type="hidden" name="id" value={r.id} />
                      <button name="status" value="pendente" className={btn("ghost", "sm")}>
                        Voltar para pendente
                      </button>
                    </ActionForm>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function Item({ label, value, className }: { label: string; value: string | null | undefined; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="text-ink">{value || "—"}</dd>
    </div>
  );
}
