/**
 * CSV cell escaping with formula-injection defense.
 * Prefixes cells that Excel/Sheets treat as formulas (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string) {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) {
    cell = `'${cell}`;
  }
  if (/[",\n\r]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}
