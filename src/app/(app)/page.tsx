import { redirect } from "next/navigation";
import { OPERACAO_HOME, requireMember } from "@/lib/auth";

export default async function Home() {
  const { can } = await requireMember();
  redirect(can.fullAccess ? "/produtos" : OPERACAO_HOME);
}
