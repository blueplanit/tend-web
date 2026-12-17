import type { SecondaryCtaCopy } from "@/lib/tool-pages";

// One line and a link to the main call to action of the page. Any tool can show it next to
// the reader's own results. The copy comes from the Tool Page entry.
export function SecondaryCta({ text, link }: SecondaryCtaCopy) {
  return (
    <p className="mt-5 border-t border-ink/10 pt-5">
      {text}{" "}
      <a
        href="#beta"
        className="inline-block py-1 font-bold text-leaf underline underline-offset-4 hover:text-leaf-dark focus-visible:outline-2 focus-visible:outline-leaf"
      >
        {link}
      </a>
    </p>
  );
}
