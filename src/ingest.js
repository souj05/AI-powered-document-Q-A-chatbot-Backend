// Usage: npm run ingest -- ../sample_manual.pdf
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAndChunkPdf } from './pdf.js';
import { indexChunks } from './pinecone.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run ingest -- <path-to.pdf>');
  process.exit(1);
}
const chunks = await loadAndChunkPdf(await fs.readFile(file));
chunks.forEach((c) => (c.source = path.basename(file)));
console.log(`Parsed ${chunks.length} chunks. Embedding + indexing...`);
console.log(`Indexed ${await indexChunks(chunks)} chunks.`);
