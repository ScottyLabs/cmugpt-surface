/**
 * URL handling for CMU Maps, the separate web app the chat embeds in an
 * iframe for building and route answers.
 */

export const CMU_MAPS_ORIGIN = "https://cmumaps.com";

/** Legacy CMU Maps origin, retained for compatibility with saved chat messages. */
const LEGACY_CMU_MAPS_ORIGIN = "https://maps.scottylabs.org";

/**
 * Accept URLs from the current or legacy CMU Maps origin, rewriting legacy URLs
 * to the current origin. Return `null` for invalid URLs and unsupported origins.
 */
function parseCmuMapsUrl(url: string | null | undefined): URL | null {
  if (url === null || url === undefined || !URL.canParse(url)) {
    return null;
  }
  const parsed = new URL(url);
  if (parsed.origin === LEGACY_CMU_MAPS_ORIGIN) {
    // Preserve the known origin by concatenating URL components. Resolving a path beginning with `//` would interpret its first segment as a different host.
    return new URL(`${CMU_MAPS_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`);
  }
  return parsed.origin === CMU_MAPS_ORIGIN ? parsed : null;
}

/**
 * Normalize a CMU Maps URL before embedding it. Migrate saved URLs from the
 * legacy origin to the current one, and convert a non-empty legacy `dest`
 * parameter to `dst` unless `dst` is already present. Building codes remain
 * unchanged. Return `null` for invalid URLs and unsupported origins.
 *
 * Every embedded map URL must pass through this function. The origin
 * restriction is required because the map iframe receives additional permissions.
 */
export function normalizedCmuMapsUrl(url: string | null | undefined): string | null {
  const parsed = parseCmuMapsUrl(url);
  if (parsed === null) {
    return null;
  }
  const legacyDest = parsed.searchParams.get("dest");
  if (legacyDest !== null && legacyDest !== "" && !parsed.searchParams.has("dst")) {
    parsed.searchParams.set("dst", legacyDest);
    parsed.searchParams.delete("dest");
  }
  return parsed.toString();
}

const prefetchedMapUrls = new Set<string>();

/**
 * Prefetch a map page before the iframe exists. The URL arrives while the
 * answer streams, but the iframe mounts only once streaming completes. The
 * link element is never removed, since removal can cancel an in-flight
 * download.
 */
export function prefetchMapDocument(url: string): void {
  if (prefetchedMapUrls.has(url)) {
    return;
  }
  prefetchedMapUrls.add(url);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = "document";
  link.href = url;
  document.head.append(link);
}
