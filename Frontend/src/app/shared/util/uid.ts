let next = 0;

/** A unique DOM id, e.g. uid('field') → "field-3". */
export function uid(prefix: string): string {
  next += 1;
  return `${prefix}-${next}`;
}
