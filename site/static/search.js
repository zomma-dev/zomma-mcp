// Rank the same public index for the browser palette and Markdown search.
const tokens = (text) => text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []

// A rare pronoun in a guide should not outweigh the subject of a question.
const functionWords = new Set(
  "a an the can could do does did how i is it me my of should to what when where which who with would you your".split(
    " ",
  ),
)

export function searchRows(index, query) {
  const all = [...new Set(tokens(query))]
  const subjects = all.filter((term) => !functionWords.has(term))
  const terms = subjects.length ? subjects : all
  if (!terms.length) return query.trim() ? [] : index
  const rows = index.map((row) => {
    const words = tokens(row.title + " " + row.text)
    return {
      row,
      title: row.title.toLowerCase(),
      heading: new Set(tokens(row.title)),
      text: row.text.toLowerCase(),
      terms: new Set(words),
      subjects: words.filter((term) => !functionWords.has(term)).join(" "),
    }
  })
  const phrase = terms.join(" ")
  const weights = terms.map((term) => {
    const hits = rows.filter((r) => r.terms.has(term)).length
    return { term, weight: Math.log((rows.length + 1) / (hits + 0.5)) }
  })
  const results = []
  for (const { row, title, heading, text, terms, subjects } of rows) {
    let score = 0
    let matched = 0
    for (const { term, weight } of weights) {
      if (terms.has(term)) {
        score += weight * (heading.has(term) ? 3 : 1)
      } else if (term.length > 2 && title.includes(term)) {
        score += weight * 1.25
      } else if (term.length > 2 && text.includes(term)) {
        score += weight * 0.4
      } else continue
      matched++
    }
    if (!matched) continue
    if (title === query.toLowerCase().trim()) score += 30
    else if (weights.length > 1 && subjects.includes(phrase)) score += 8
    results.push({ ...row, score: score * (1 + matched / weights.length) })
  }
  return results.sort((a, b) => b.score - a.score)
}
