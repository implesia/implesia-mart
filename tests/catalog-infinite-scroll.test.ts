import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Product } from "../app/(client)/_data/products/catalog-meta";
import { mergeUniqueProducts } from "../lib/mart-api/catalog-client";

function makeProduct(id: string, title: string): Product {
  return {
    id,
    slug: id,
    title,
    subtitle: "",
    categoryId: "gadgets",
    price: 500,
    imageSrc: `/media/products/${id}.jpg`,
    imageAlt: title,
    status: "available",
  };
}

describe("catalog infinite scroll helpers", () => {
  it("appends incoming batch in order and deduplicates overlapping product IDs", () => {
    const page1 = [makeProduct("p1", "One"), makeProduct("p2", "Two")];
    const page2 = [
      makeProduct("p2", "Two Duplicate"),
      makeProduct("p3", "Three"),
      makeProduct("p4", "Four"),
    ];

    const merged = mergeUniqueProducts(page1, page2);
    assert.deepEqual(
      merged.map((p) => p.id),
      ["p1", "p2", "p3", "p4"],
    );
    assert.equal(merged[1].title, "Two");
  });

  it("handles empty incoming batches without mutating existing array", () => {
    const page1 = [makeProduct("p1", "One")];
    const merged = mergeUniqueProducts(page1, []);
    assert.deepEqual(merged, page1);
    assert.notEqual(merged, page1);
  });
});
