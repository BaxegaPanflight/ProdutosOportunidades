import { PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { VendorForm } from "../vendor-form";

// a pesquisa na internet roda depois do envio do formulário, na mesma função
export const maxDuration = 300;

export const metadata = { title: "Novo produto · Cadastro de produtos Vendedor" };

export default async function NovoProdutoVendedor() {
  const { supabase, profile } = await requireMember();
  const [segs, custs] = await Promise.all([
    supabase.from("segments").select("id, name").order("sort_order").order("name"),
    supabase.from("customers").select("name").order("name"),
  ]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Novo produto"
        subtitle="Campos com * são obrigatórios. O cadastro vai para a Aprovação de produtos."
      />
      <VendorForm
        segments={segs.data ?? []}
        customers={(custs.data ?? []).map((c) => c.name)}
        sellerName={profile.full_name ?? profile.email ?? ""}
        today={today}
      />
    </div>
  );
}
