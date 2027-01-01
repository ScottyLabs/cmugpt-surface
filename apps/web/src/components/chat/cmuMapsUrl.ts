/**
 * URL handling for CMU Maps, the separate web app the chat embeds in an
 * iframe for building and route answers.
 */

export const CMU_MAPS_ORIGIN = "https://cmumaps.com";

/**
 * The address CMU Maps used before it moved. Saved messages still contain it,
 * and it no longer serves the map.
 */
const LEGACY_CMU_MAPS_ORIGIN = "https://maps.scottylabs.org";

/** Parse a CMU Maps URL and move it to the current origin. Null for any other site. */
function parseCmuMapsUrl(url: string | null | undefined): URL | null {
  if (url === null || url === undefined || !URL.canParse(url)) {
    return null;
  }
  const parsed = new URL(url);
  if (parsed.origin === LEGACY_CMU_MAPS_ORIGIN) {
    // Join the strings instead of resolving the path against the origin. A path that starts with "//" would otherwise be read as another host.
    return new URL(`${CMU_MAPS_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`);
  }
  return parsed.origin === CMU_MAPS_ORIGIN ? parsed : null;
}

/**
 * The map URL to embed, or null when it is not on the CMU Maps origin. The
 * origin check is what makes the iframe permissions safe, so every embedded
 * map URL must pass through here. It also moves saved URLs to the current
 * origin and renames the legacy `dest` parameter to `dst`. The agent addresses
 * buildings by code, so waypoints require no rewriting.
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
