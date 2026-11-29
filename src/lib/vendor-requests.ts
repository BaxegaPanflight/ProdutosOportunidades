import type { Tone } from "@/lib/labels";

/** Cadastro de produtos Vendedor → Aprovação de produtos */
export type VendorRequestStatus = "pendente" | "aprovado" | "reprovado";

export const VENDOR_STATUS: Record<VendorRequestStatus, { label: string; tone: Tone }> = {
  pendente: { label: "Pendente", tone: "amber" },
  aprovado: { label: "Aprovado", tone: "green" },
  reprovado: { label: "Reprovado", tone: "red" },
};

export const PRICE_FIELDS = [
  ["price_competitor_reseller", "Preço - Concorrente - Revenda Paga"],
  ["price_competitor_consumer", "Preço - Concorrente - Consumidor Paga"],
  ["price_original_reseller", "Preço - Original - Revenda Paga"],
  ["price_original_consumer_list", "Preço - Original - Consumidor Paga - Lista"],
  ["price_original_consumer_fleet", "Preço - Original - Consumidor Paga - Frotista"],
] as const;

export type PriceField = (typeof PRICE_FIELDS)[number][0];

type Person = { full_name: string | null; email: string | null } | null;

export type VendorRequest = {
  id: string;
  oem: string;
  quantity: number;
  contact: string;
  description: string | null;
  brand: string | null;
  similar_product_pa: string | null;
  application: string | null;
  request_date: string;
  notes: string | null;
  status: VendorRequestStatus;
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  customer: { name: string } | null;
  segment: { name: string } | null;
  seller: Person;
  reviewer: Person;
} & Record<PriceField, number | null>;

export const VENDOR_REQUEST_SELECT = `
  id, oem, quantity, contact, description, brand, similar_product_pa, application,
  request_date, notes, status, review_notes, reviewed_at, created_at,
  price_competitor_reseller, price_competitor_consumer, price_original_reseller,
  price_original_consumer_list, price_original_consumer_fleet,
  customer:customers(name),
  segment:segments(name),
  seller:profiles!vendor_product_requests_seller_id_fkey(full_name, email),
  reviewer:profiles!vendor_product_requests_reviewed_by_fkey(full_name, email)
`;

export const personName = (p: Person) => p?.full_name || p?.email || "—";

/** "1.234,56" | "1234.56" | "R$ 10" → número; null se vazio; NaN se inválido. */
export function parseDecimal(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").replace(/[R$\s]/g, "");
  if (!s) return null;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}
