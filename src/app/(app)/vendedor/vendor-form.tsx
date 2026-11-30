"use client";

import { useActionState, type ReactNode } from "react";
import { SubmitButton } from "@/components/forms";
import { Card, Field, Input, LinkButton, Select, Textarea } from "@/components/ui";
import { PRICE_FIELDS } from "@/lib/vendor-requests";
import { createVendorRequest, type VendorFormState } from "./actions";

export function VendorForm({
  segments,
  customers,
  sellerName,
  today,
}: {
  segments: { id: string; name: string }[];
  customers: string[];
  sellerName: string;
  today: string;
}) {
  const [state, action] = useActionState<VendorFormState, FormData>(createVendorRequest, null);
  const v = (k: string, fallback = "") => state?.values?.[k] ?? fallback;
  // key muda a cada erro → campos voltam com o que foi digitado (o React limpa o formulário após a ação)
  const k = (name: string) => `${name}-${state?.ts ?? 0}`;
  const err = (name: string) => state?.fieldErrors?.[name];
  const label = (text: string, required?: boolean) => (required ? `${text} *` : text);

  return (
    <form action={action} className="flex flex-col gap-4">
      <Card title="Cadastro">
        <div className="flex flex-col gap-4">
          {/* já vêm preenchidos */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Data">
              <Input key={k("request_date")} name="request_date" type="date" defaultValue={v("request_date", today)} />
            </Field>
            <Field label="Vendedor">
              <Input value={sellerName} readOnly disabled />
            </Field>
          </div>
          {/* obrigatórios, juntos */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <F error={err("oem")}>
              <Field label={label("OEM", true)}>
                <Input key={k("oem")} name="oem" defaultValue={v("oem")} required autoFocus className="font-mono" />
              </Field>
            </F>
            <F error={err("quantity")}>
              <Field label={label("Quantidade", true)}>
                <Input key={k("quantity")} name="quantity" defaultValue={v("quantity")} required inputMode="decimal" />
              </Field>
            </F>
            <F error={err("customer")}>
              <Field label={label("Cliente", true)} hint="Escolha da lista ou digite um novo">
                <Input key={k("customer")} name="customer" defaultValue={v("customer")} required list="vendor-customers" />
                <datalist id="vendor-customers">
                  {customers.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
            </F>
            <F error={err("contact")}>
              <Field label={label("Contato", true)}>
                <Input key={k("contact")} name="contact" defaultValue={v("contact")} required />
              </Field>
            </F>
          </div>
        </div>
      </Card>

      <Card title="Produto">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Descrição" className="sm:col-span-2">
            <Input key={k("description")} name="description" defaultValue={v("description")} />
          </Field>
          <Field label="Marca">
            <Input key={k("brand")} name="brand" defaultValue={v("brand")} />
          </Field>
          <Field label="Segmento">
            <Select key={k("segment_id")} name="segment_id" defaultValue={v("segment_id")}>
              <option value="">—</option>
              {segments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Produto Similar (PA)">
            <Input key={k("similar_product_pa")} name="similar_product_pa" defaultValue={v("similar_product_pa")} />
          </Field>
          <Field label="Aplicação">
            <Input key={k("application")} name="application" defaultValue={v("application")} />
          </Field>
        </div>
      </Card>

      <Card title="Preços (R$)">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRICE_FIELDS.map(([name, text]) => (
            <F key={name} error={err(name)}>
              <Field label={text}>
                <Input key={k(name)} name={name} defaultValue={v(name)} inputMode="decimal" placeholder="0,00" />
              </Field>
            </F>
          ))}
        </div>
      </Card>

      <Card title="Observação">
        <Textarea key={k("notes")} name="notes" defaultValue={v("notes")} rows={4} />
      </Card>

      {state?.error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <LinkButton href="/vendedor" variant="secondary">
          Cancelar
        </LinkButton>
        <SubmitButton pendingText="Enviando…">Enviar para aprovação</SubmitButton>
      </div>
    </form>
  );
}

/** Envolve um campo e mostra a mensagem de erro dele. */
function F({ error, children }: { error?: string; children: ReactNode }) {
  return (
    <div className={error ? "[&_input]:border-red-500" : undefined}>
      {children}
      {error && <p className="mt-1 text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}
