"use client";

import clsx from "clsx";
import { useRef } from "react";
import { btn } from "@/components/ui";

/**
 * Aprovar / Reprovar no mesmo formulário: a escolha vai num campo escondido
 * (o valor do botão clicado nem sempre chega à ação do servidor).
 */
export function ReviewButtons() {
  const status = useRef<HTMLInputElement>(null);
  const set = (v: string) => () => {
    if (status.current) status.current.value = v;
  };
  return (
    <>
      <input ref={status} type="hidden" name="status" defaultValue="" />
      <button type="submit" onClick={set("aprovado")} className={clsx(btn("primary"), "bg-emerald-700 hover:bg-emerald-800")}>
        Aprovar
      </button>
      <button type="submit" onClick={set("reprovado")} className={clsx(btn("primary"), "bg-red-700 hover:bg-red-800")}>
        Reprovar
      </button>
    </>
  );
}
