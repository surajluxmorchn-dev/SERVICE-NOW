export function matchesSearch(query, ...searchableValues) {
  const searchTerms = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!searchTerms.length) return false;

  const words = searchableValues.flatMap((value) =>
    String(value ?? "").toLowerCase().match(/[a-z0-9]+/g) || []
  );
  const compactText = words.join("");

  return searchTerms.every((term) =>
    words.some((word) => word.includes(term)) || compactText.includes(term)
  );
}
