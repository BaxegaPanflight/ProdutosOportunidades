import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PATH_HEADER } from "@/lib/path-header";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "diretoria" | "supervisao" | "operacao";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: AppRole;
  active: boolean;
}

/** Telas que a Operação pode abrir (o resto redireciona para o Cadastro de produtos Vendedor). */
export const OPERACAO_PATHS = ["/vendedor", "/aprovacao-produtos", "/conta"];
export const OPERACAO_HOME = "/vendedor";

const allowedForOperacao = (path: string) => OPERACAO_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

/** Usuário logado + perfil (uma consulta por requisição). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active")
    .eq("id", userId)
    .maybeSingle();
  return { supabase, profile: (profile as Profile | null) ?? null };
});

/** Exige usuário ativo. Retorna cliente + perfil + permissões. */
export async function requireMember() {
  const { supabase, profile } = await getSession();
  if (!profile) redirect("/login");
  if (!profile.active) redirect("/aguardando");
  if (profile.role === "operacao") {
    // vale para páginas e para as ações (formulários) delas
    const path = (await headers()).get(PATH_HEADER) ?? "";
    if (!allowedForOperacao(path)) redirect(OPERACAO_HOME);
  }
  return {
    supabase,
    profile,
    can: {
      strategic: profile.role === "diretoria" || profile.role === "supervisao",
      delete: profile.role === "diretoria" || profile.role === "supervisao",
      import: profile.role === "diretoria" || profile.role === "supervisao",
      manageUsers: profile.role === "diretoria",
      /** aprovar/reprovar os cadastros de produtos dos vendedores */
      approve: true,
      /** acesso às telas de produtos, clientes, cadastros etc. (Operação só usa as telas de vendedor/aprovação) */
      fullAccess: profile.role !== "operacao",
    },
  };
}

export type Can = Awaited<ReturnType<typeof requireMember>>["can"];
