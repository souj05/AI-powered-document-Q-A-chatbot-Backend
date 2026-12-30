/** Split text into overlapping chunks, preferring paragraph/sentence boundaries. */
export function chunkText(text, { size = 1000, overlap = 150 } = {}) {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const units = clean
    .split(/\n\n+/)
    .flatMap((p) => p.match(/[^.!?\n]+[.!?]*\s*/g) ?? [p])
    .map((u) => u.trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';
  for (const unit of units) {
    if (unit.length > size) {
      if (current) { chunks.push(current); current = ''; }
      for (let i = 0; i < unit.length; i += size - overlap) chunks.push(unit.slice(i, i + size));
      continue;
    }
    if ((current + ' ' + unit).length > size && current) {
      chunks.push(current);
      current = current.slice(-overlap).replace(/^\S*\s/, '') + ' ' + unit;
    } else {
      current = current ? current + ' ' + unit : unit;
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks.map((c) => c.trim()).filter(Boolean);
}
