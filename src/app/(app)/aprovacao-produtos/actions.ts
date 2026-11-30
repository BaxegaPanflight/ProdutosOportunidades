"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireMember } from "@/lib/auth";
import { friendlyError, type ActionState } from "@/lib/errors";
import { VENDOR_STATUS, type VendorRequestStatus } from "@/lib/vendor-requests";
import { runWebSearch, webSearchConfigured } from "@/lib/web-search";

/** Aprova, reprova ou volta para pendente (Diretoria, Supervisão ou Operação). */
export async function reviewVendorRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, can } = await requireMember();
  if (!can.approve) return { error: "Você não tem permissão para aprovar." };

  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "") as VendorRequestStatus;
  if (!id || !(status in VENDOR_STATUS)) return { error: "Ação inválida." };
  const reviewNotes = String(fd.get("review_notes") ?? "").trim() || null;

  const { data, error } = await supabase
    .from("vendor_product_requests")
    .update(status === "pendente" ? { status } : { status, review_notes: reviewNotes })
    .eq("id", id)
    .select("id");
  if (error) return { error: friendlyError(error) };
  if (!data?.length) return { error: "Cadastro não encontrado." };

  revalidatePath("/aprovacao-produtos");
  revalidatePath("/vendedor");
  return { ok: true };
}

/** Faz uma nova pesquisa na internet pelo OEM do cadastro (a anterior fica guardada). */
export async function rerunWebSearch(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireMember();
  if (!webSearchConfigured()) return { error: "Pesquisa na internet não configurada (falta a chave ANTHROPIC_API_KEY no Vercel)." };
  const { data: req, error } = await supabase
    .from("vendor_product_requests")
    .select("id, oem, description, brand, application")
    .eq("id", String(fd.get("id") ?? ""))
    .maybeSingle();
  if (error) return { error: friendlyError(error) };
  if (!req) return { error: "Cadastro não encontrado." };
  after(() => runWebSearch(supabase, req));
  revalidatePath("/aprovacao-produtos");
  return { ok: true, message: "Pesquisa iniciada. Atualize a página em alguns segundos." };
}
