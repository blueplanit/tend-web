"use client";

import { useEffect, useRef, useState } from "react";
import { keepFocus } from "./number-field";

// A "?" button that shows a short note. It opens with a click, a tap or a key, not on hover:
// a phone has no hover. Escape, a press elsewhere or a move of the focus closes it, so only
// one note is open at a time.
// The note opens below the nearest parent with `relative`, as wide as that parent.
export function HelpNote({ button, note }: { button: string; note: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnPress(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnPress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <span ref={root} className="contents">
      <button
        type="button"
        aria-label={button}
        aria-expanded={isOpen}
        onMouseDown={keepFocus}
        onClick={() => setIsOpen(!isOpen)}
        onBlur={() => setIsOpen(false)}
        className="-mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-leaf hover:text-leaf-dark focus-visible:outline-2 focus-visible:outline-leaf"
      >
        <span
          aria-hidden="true"
          className="grid size-6 place-items-center rounded-full border-2 border-current text-sm leading-none font-bold"
        >
          ?
        </span>
      </button>
      {/* Always on the page, so a screen reader announces the note when it opens. */}
      <span role="status" className="absolute inset-x-0 top-full z-10">
        {isOpen && (
          <span className="mt-1 block rounded-2xl bg-ink px-4 py-3.5 leading-snug text-white">{note}</span>
        )}
      </span>
    </span>
  );
}
