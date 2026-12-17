import { BetaButtons } from "@/components/landing/beta-buttons";
import type { SecondaryCtaCopy } from "@/lib/tool-pages";

// The notice of a "Coming soon" button is the home page's.
export type SecondaryCtaProps = SecondaryCtaCopy & { comingSoonNotice: string };

// A call to action next to the reader's own results, with the beta buttons. Any tool can show
// it. The copy comes from the Tool Page entry.
export function SecondaryCta({ heading, body, comingSoonNotice }: SecondaryCtaProps) {
  return (
    <div className="rounded-3xl bg-leaf p-5 text-white sm:p-6">
      <h3 className="font-display text-xl leading-tight font-semibold">{heading}</h3>
      <p className="mt-1">{body}</p>
      <div className="mt-4">
        <BetaButtons location="tool_page" tone="dark" isCompact comingSoonNotice={comingSoonNotice} />
      </div>
    </div>
  );
}
