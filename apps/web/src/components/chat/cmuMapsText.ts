/** A place name fit to show, or "N/A" when the server did not supply one. */
export function mapDisplayValue(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed !== undefined && trimmed !== "" ? (value ?? "N/A") : "N/A";
}
