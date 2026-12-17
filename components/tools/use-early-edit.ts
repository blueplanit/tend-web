import { useEffectEvent, useLayoutEffect } from "react";

// A reader can change a field of the server HTML before React starts. React keeps the field
// as it is, but its state still holds the old value. `adopt` runs once, when React starts.
// It reads the field, and gives the state the value that the reader sees.
export function useEarlyEdit(adopt: () => void) {
  const adoptEdit = useEffectEvent(adopt);
  // A layout effect, so it reads the field before another render can put the old value back.
  useLayoutEffect(() => adoptEdit(), []);
}
