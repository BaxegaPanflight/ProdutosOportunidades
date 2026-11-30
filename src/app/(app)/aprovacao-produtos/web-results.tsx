import { ExternalLink, Globe, RefreshCw } from "lucide-react";
import { ActionForm } from "@/components/forms";
import { Badge, btn } from "@/components/ui";
import { fmtDate, fmtMoney } from "@/lib/format";
import { RELEVANCE, WEB_STATUS, type WebSearch } from "@/lib/web-search";
import { rerunWebSearch } from "./actions";

/** "O que encontramos na internet" para um cadastro (última pesquisa feita). */
export function WebResults({ requestId, search, total }: { requestId: string; search?: WebSearch; total: number }) {
  return (
    <details className="mt-4 rounded-md border border-line" open={search?.status === "concluida" || undefined}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-sm font-medium text-ink">
        <Globe className="size-4 text-ink-faint" aria-hidden />
        O que encontramos na internet
        {search ? (
          <>
            <Badge tone={WEB_STATUS[search.status].tone}>{WEB_STATUS[search.status].label}</Badge>
            {search.status === "concluida" && <span className="text-ink-soft">{search.results.length} página(s)</span>}
            <span className="font-normal text-ink-faint">
              {fmtDate(search.created_at, true)}
              {total > 1 && ` · ${total} pesquisas`}
            </span>
          </>
        ) : (
          <span className="font-normal text-ink-faint">nenhuma pesquisa</span>
        )}
      </summary>

      <div className="flex flex-col gap-3 border-t border-line p-3 text-sm">
        {search?.status === "buscando" && <p className="text-ink-soft">Pesquisando… atualize a página em alguns segundos.</p>}
        {search?.status === "erro" && <p className="text-red-700 dark:text-red-400">{search.error_message}</p>}
        {search?.summary && <p className="whitespace-pre-wrap text-ink">{search.summary}</p>}

        {search?.results.length ? (
          <ol className="flex flex-col gap-3">
            {[...search.results]
              .sort((a, b) => a.position - b.position)
              .map((r) => (
                <li key={r.id} className="flex gap-3 rounded-md bg-surface p-3">
                  {r.data.foto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.data.foto} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-16 shrink-0 rounded object-contain bg-panel" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                        {r.title || r.url}
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                      <Badge tone={RELEVANCE[r.relevance].tone}>{RELEVANCE[r.relevance].label}</Badge>
                      {r.site && <span className="text-xs text-ink-faint">{r.site}</span>}
                    </div>
                    {r.snippet && <p className="mt-1 text-ink-soft">{r.snippet}</p>}
                    <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <D label="Descrição" value={r.data.descricao} />
                      <D label="Marca" value={r.data.marca} />
                      <D label="Aplicação" value={r.data.aplicacao} />
                      <D label="Equivalentes" value={r.data.equivalentes?.join(", ")} />
                      <D
                        label="Preço"
                        value={
                          r.data.preco == null
                            ? null
                            : !r.data.moeda || r.data.moeda === "BRL"
                              ? fmtMoney(r.data.preco)
                              : `${r.data.moeda} ${r.data.preco.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                        }
                      />
                    </dl>
                  </div>
                </li>
              ))}
          </ol>
        ) : null}

        <ActionForm action={rerunWebSearch} resetOnSuccess={false}>
          <input type="hidden" name="id" value={requestId} />
          <button className={btn("secondary", "sm")}>
            <RefreshCw className="size-3.5" aria-hidden /> {search ? "Pesquisar novamente" : "Pesquisar na internet"}
          </button>
        </ActionForm>
      </div>
    </details>
  );
}

function D({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt className="inline text-ink-faint">{label}: </dt>
      <dd className="inline text-ink">{value}</dd>
    </div>
  );
}
