import { useEffectEvent, useLayoutEffect } from "react";

// A reader can change a field of the server HTML before React starts. React keeps the field
// as it is, but its state still holds the old value. `adopt` compares the two, and gives the
// state the value that the reader sees. It runs each time the field comes on the page, so it
// must change nothing when the two agree.
export function useEarlyEdit(adopt: () => void) {
  const adoptEdit = useEffectEvent(adopt);
  // A layout effect, so it reads the field before another render can put the old value back.
  useLayoutEffect(() => adoptEdit(), []);
}
