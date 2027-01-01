import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizedCmuMapsUrl } from "./cmuMapsUrl.ts";

await test("accepts URLs on the CMU Maps origin", () => {
  const url = "https://cmumaps.com/WEH?src=GHC&dst=WEH";
  assert.equal(normalizedCmuMapsUrl(url), url);
});

await test("migrates legacy CMU Maps URLs and destination parameters", () => {
  assert.equal(
    normalizedCmuMapsUrl("https://maps.scottylabs.org/WEH?src=GHC&dest=WEH"),
    "https://cmumaps.com/WEH?src=GHC&dst=WEH",
  );
});

await test("preserves the trusted origin for paths beginning with double slashes", () => {
  assert.equal(
    normalizedCmuMapsUrl("https://maps.scottylabs.org//example.com/WEH"),
    "https://cmumaps.com//example.com/WEH",
  );
});

await test("rejects malformed URLs and unsupported origins", () => {
  const rejected = [
    "https://example.com/WEH",
    "https://cmumaps.com.example.com/WEH",
    "http://cmumaps.com/WEH",
    "https://maps.scottylabs.org.example.com/WEH",
    "javascript:alert(1)",
    "not a url",
    "",
    null,
    undefined,
  ];
  for (const url of rejected) {
    assert.equal(normalizedCmuMapsUrl(url), null, String(url));
  }
});
