/**
 * Wrapped code keeps the file's own indentation: a line hangs at its leading spaces plus two
 * columns, by a class (`hang-0`, `hang-2` ... `hang-8`, in base.css; odd indents round down, deeper ones hang at 8), since the CSP allows no inline style.
 */
export function hangClass(line: string): string {
  const lead = /^ */.exec(line)?.[0].length ?? 0
  return `hang-${Math.min(8, lead - (lead % 2))}`
}
