"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { friendlyError, type ActionState } from "@/lib/errors";
import { PRICE_FIELDS, parseDecimal } from "@/lib/vendor-requests";
import { runWebSearch } from "@/lib/web-search";

export type VendorFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** devolve o que foi digitado para não perder o formulário quando há erro */
  values?: Record<string, string>;
  ts?: number;
} | null;

const s = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : v;
};

export async function createVendorRequest(_: VendorFormState, fd: FormData): Promise<VendorFormState> {
  const { supabase } = await requireMember();

  const values: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (!k.startsWith("$") && typeof v === "string") values[k] = v;
  });
  const fail = (error: string, fieldErrors?: Record<string, string>): VendorFormState => ({
    error,
    fieldErrors,
    values,
    ts: Date.now(),
  });

  const errors: Record<string, string> = {};
  const oem = s(fd, "oem");
  const customer = s(fd, "customer");
  const contact = s(fd, "contact");
  const quantity = parseDecimal(fd.get("quantity"));

  if (!oem) errors.oem = "Informe o OEM.";
  if (quantity === null || Number.isNaN(quantity) || quantity <= 0) errors.quantity = "Informe uma quantidade maior que zero.";
  if (!customer) errors.customer = "Informe o cliente.";
  if (!contact) errors.contact = "Informe o contato.";

  const prices: Record<string, number | null> = {};
  for (const [key] of PRICE_FIELDS) {
    const v = parseDecimal(fd.get(key));
    if (v !== null && (Number.isNaN(v) || v < 0)) errors[key] = "Valor inválido.";
    else prices[key] = v;
  }
  if (Object.keys(errors).length) return fail("Preencha os campos obrigatórios destacados.", errors);

  // cliente existente é reaproveitado (sem diferença de maiúsculas/espaços); senão é criado
  const { data: customerId, error: custErr } = await supabase.rpc("ensure_customer", { p_name: customer });
  if (custErr || !customerId) return fail(friendlyError(custErr));

  const { data: created, error } = await supabase.from("vendor_product_requests").insert({
    oem,
    quantity,
    customer_id: customerId,
    contact,
    description: s(fd, "description"),
    brand: s(fd, "brand"),
    segment_id: s(fd, "segment_id"),
    similar_product_pa: s(fd, "similar_product_pa"),
    application: s(fd, "application"),
    ...(s(fd, "request_date") ? { request_date: s(fd, "request_date") } : {}),
    notes: s(fd, "notes"),
    ...prices,
  }).select("id, oem, description, brand, application").single();
  if (error || !created) return fail(friendlyError(error));

  // pesquisa na internet pelo OEM depois de responder (o vendedor não espera)
  after(() => runWebSearch(supabase, created));

  revalidatePath("/vendedor");
  revalidatePath("/aprovacao-produtos");
  redirect("/vendedor?enviado=1");
}

export async function deleteVendorRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireMember();
  const { data, error } = await supabase
    .from("vendor_product_requests")
    .delete()
    .eq("id", s(fd, "id")!)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: "Só é possível excluir cadastros pendentes." };
  revalidatePath("/vendedor");
  revalidatePath("/aprovacao-produtos");
  return { ok: true };
}
