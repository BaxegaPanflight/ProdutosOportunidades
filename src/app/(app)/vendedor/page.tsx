import { Plus } from "lucide-react";
import { DeleteButton } from "@/components/forms";
import { Badge, Card, Empty, LinkButton, PageHeader, Table } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { fmtDate, fmtNum } from "@/lib/format";
import { VENDOR_REQUEST_SELECT, VENDOR_STATUS, personName, type VendorRequest } from "@/lib/vendor-requests";
import { deleteVendorRequest } from "./actions";

export const metadata = { title: "Cadastro de produtos Vendedor" };

export default async function CadastroVendedor({ searchParams }: { searchParams: Promise<{ enviado?: string }> }) {
  const { enviado } = await searchParams;
  const { supabase, profile } = await requireMember();
  const { data, error } = await supabase
    .from("vendor_product_requests")
    .select(VENDOR_REQUEST_SELECT)
    .eq("seller_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(500)
    .overrideTypes<VendorRequest[], { merge: false }>();
  const rows = data ?? [];

  return (
    <>
      <PageHeader
        title="Cadastro de produtos Vendedor"
        subtitle="Seus cadastros e a situação de aprovação de cada um"
        actions={
          <LinkButton href="/vendedor/novo">
            <Plus className="size-4" aria-hidden /> Novo produto
          </LinkButton>
        }
      />
      {enviado && (
        <p role="status" className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          Cadastro enviado para aprovação.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error.message}
        </p>
      )}
      <Card bodyClassName="p-0">
        {!rows.length ? (
          <Empty>Nenhum produto cadastrado ainda.</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Data</th>
                <th>OEM</th>
                <th>Descrição</th>
                <th className="text-right">Qtd</th>
                <th>Cliente</th>
                <th>Contato</th>
                <th>Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDate(r.request_date)}</td>
                  <td className="whitespace-nowrap font-mono font-medium">{r.oem}</td>
                  <td>{r.description ?? "—"}</td>
                  <td className="text-right tabular-nums">{fmtNum(r.quantity)}</td>
                  <td>{r.customer?.name ?? "—"}</td>
                  <td>{r.contact}</td>
                  <td>
                    <Badge tone={VENDOR_STATUS[r.status].tone}>{VENDOR_STATUS[r.status].label}</Badge>
                    {r.status !== "pendente" && (
                      <div className="mt-1 text-xs text-ink-faint">
                        {personName(r.reviewer)} · {fmtDate(r.reviewed_at)}
                        {r.review_notes && <div className="italic">“{r.review_notes}”</div>}
                      </div>
                    )}
                  </td>
                  <td className="text-right">
                    {r.status === "pendente" && (
                      <DeleteButton
                        action={deleteVendorRequest}
                        fields={{ id: r.id }}
                        confirmText={`Excluir o cadastro ${r.oem}?`}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
