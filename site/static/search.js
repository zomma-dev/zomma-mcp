// Rank the same public index for the browser palette and Markdown search.
const tokens = (text) => text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []

export function searchRows(index, query) {
  const terms = [...new Set(tokens(query))]
  if (!terms.length) return query.trim() ? [] : index
  const rows = index.map((row) => ({
    row,
    title: row.title.toLowerCase(),
    text: row.text.toLowerCase(),
    terms: new Set(tokens([row.title, row.text].join(" "))),
  }))
  const weights = terms.map((term) => {
    const hits = rows.filter((r) => r.terms.has(term)).length
    return { term, weight: Math.log((rows.length + 1) / (hits + 0.5)) }
  })
  const results = []
  for (const { row, title, text, terms } of rows) {
    let score = 0
    let matched = 0
    for (const { term, weight } of weights) {
      if (terms.has(term)) {
        score += weight * (title.includes(term) ? 3 : 1)
      } else if (term.length > 2 && title.includes(term)) {
        score += weight * 1.25
      } else if (term.length > 2 && text.includes(term)) {
        score += weight * 0.4
      } else continue
      matched++
    }
    if (!matched) continue
    if (title === query.toLowerCase().trim()) score += 30
    results.push({ ...row, score: score * (1 + matched / weights.length) })
  }
  return results.sort((a, b) => b.score - a.score)
}
