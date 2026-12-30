import pdf from 'pdf-parse/lib/pdf-parse.js';
import { chunkText } from './chunker.js';
import { config } from './config.js';

/** Parse a PDF buffer and return chunks with page numbers: [{ text, page }] */
export async function loadAndChunkPdf(buffer) {
  const pages = [];
  await pdf(buffer, {
    // Called once per page, in order, so we can keep page numbers for citations.
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent();
      const text = content.items.map((i) => i.str).join(' ');
      pages.push(text);
      return text;
    },
  });

  const chunks = [];
  pages.forEach((text, idx) => {
    for (const c of chunkText(text, { size: config.chunkSize, overlap: config.chunkOverlap })) {
      chunks.push({ text: c, page: idx + 1 });
    }
  });
  return chunks;
}
