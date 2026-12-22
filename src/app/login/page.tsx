import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth/session";
import { DualBrand } from "@/components/dual-brand";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getMember()) redirect("/");
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="card w-full max-w-sm p-7">
        <DualBrand />
        <h1 className="h1 mt-6">Proposals</h1>
        <LoginForm />
      </div>
    </main>
  );
}
