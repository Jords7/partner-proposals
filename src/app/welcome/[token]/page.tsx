import { WelcomeForm } from "./welcome-form";
import { DualBrand } from "@/components/dual-brand";

export const metadata = { robots: { index: false, follow: false } };

export default async function Welcome({ params }: PageProps<"/welcome/[token]">) {
  const { token } = await params;
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="card w-full max-w-sm p-7">
        <DualBrand />
        <h1 className="h1 mt-6">Set your password</h1>
        <p className="mt-2 text-sm text-muted">This link works once. Use at least 12 characters.</p>
        <WelcomeForm token={token} />
      </div>
    </main>
  );
}
