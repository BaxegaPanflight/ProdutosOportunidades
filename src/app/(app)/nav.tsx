"use client";

import clsx from "clsx";
import { Boxes, Building2, ClipboardCheck, ClipboardList, FileUp, ListTree, PlusCircle, UserCircle, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavProps {
  canImport: boolean;
  canManageUsers: boolean;
  canManageLists: boolean;
  /** aprovam os produtos cadastrados pelos vendedores */
  canApprove: boolean;
  /** false = Operação: só as telas de cadastro/aprovação de produtos dos vendedores */
  fullAccess: boolean;
}

/** collapsed: menu recolhido no computador (só ícones, nome no balão ao passar o mouse) */
export function Nav({ canImport, canManageUsers, canManageLists, canApprove, fullAccess, collapsed = false }: NavProps & { collapsed?: boolean }) {
  const path = usePathname();
  const items = [
    { href: "/vendedor", label: "Cadastro de produtos Vendedor", icon: ClipboardList },
    ...(canApprove ? [{ href: "/aprovacao-produtos", label: "Aprovação de produtos", icon: ClipboardCheck }] : []),
    ...(fullAccess
      ? [
          { href: "/produtos", label: "Produtos", icon: Boxes, match: (p: string) => p.startsWith("/produtos") && p !== "/produtos/novo" },
          { href: "/produtos/novo", label: "Novo produto", icon: PlusCircle, match: (p: string) => p === "/produtos/novo" },
          { href: "/clientes", label: "Clientes", icon: Building2 },
          ...(canImport ? [{ href: "/importar", label: "Importar planilha", icon: FileUp }] : []),
          { href: "/cadastros", label: canManageLists ? "Cadastros" : "Fabricantes", icon: ListTree },
          ...(canManageUsers ? [{ href: "/usuarios", label: "Usuários", icon: Users }] : []),
        ]
      : []),
    { href: "/conta", label: "Minha conta", icon: UserCircle },
  ];
  return (
    <nav className="flex flex-col gap-0.5 pb-3">
      {items.map((it) => {
        const active = it.match ? it.match(path) : path.startsWith(it.href);
        const Icon = it.icon;
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            aria-label={collapsed ? it.label : undefined}
            title={collapsed ? it.label : undefined}
            className={clsx(
              "relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors lg:py-2",
              collapsed && "lg:justify-center lg:px-0",
              active
                ? "bg-brand-50 font-semibold text-brand-800 before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-brand-700"
                : "text-ink-soft hover:bg-surface hover:text-ink",
            )}
          >
            <Icon className={clsx("size-[18px] shrink-0", active ? "text-brand-700" : "text-ink-faint")} aria-hidden />
            <span className={clsx("truncate", collapsed && "lg:hidden")}>{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
