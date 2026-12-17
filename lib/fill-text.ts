// Replaces each {placeholder} in a copy text, such as {amount}, with its value.
export function fillText(copyText: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, () => value),
    copyText,
  );
}
