import { SecretSauceLogo } from "@/components/secret-sauce-logo";
import { JordsLogo } from "@/components/jords-logo";

// Both studios' marks, for the shared dashboard only. Never on a client page.
export function DualBrand() {
  return (
    <span className="flex items-center gap-3 text-ink">
      <SecretSauceLogo className="h-[18px] w-auto" />
      <span aria-hidden className="h-5 w-px bg-line" />
      <JordsLogo className="h-4 w-auto" />
    </span>
  );
}
