import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth/session";
import { getSettings } from "@/lib/data";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getMember()) redirect("/");
  const s = await getSettings();
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="card w-full max-w-sm p-7">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">{s.partnerName}</p>
        <h1 className="h1 mt-1">Proposals</h1>
        <LoginForm />
      </div>
    </main>
  );
}
