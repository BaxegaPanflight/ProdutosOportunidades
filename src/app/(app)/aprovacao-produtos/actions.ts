"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { friendlyError, type ActionState } from "@/lib/errors";
import { VENDOR_STATUS, type VendorRequestStatus } from "@/lib/vendor-requests";

/** Aprova, reprova ou volta para pendente. O banco só aceita Diretoria/Supervisão. */
export async function reviewVendorRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, can } = await requireMember();
  if (!can.strategic) return { error: "Somente Diretoria ou Supervisão podem aprovar." };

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
