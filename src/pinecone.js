import { Pinecone } from '@pinecone-database/pinecone';
import { config } from './config.js';

const EMBED_BATCH = 90;   // hosted embedding endpoint limits inputs per request
const UPSERT_BATCH = 100;

let pc;
let ready = false;

function client() {
  if (!config.pineconeKey) throw new Error('PINECONE_API_KEY is not set');
  return (pc ??= new Pinecone({ apiKey: config.pineconeKey }));
}

/** Create the index once (same spec as the Python app), then return a namespace handle. */
async function getNamespace(name = config.namespace) {
  const c = client();
  if (!ready) {
    const existing = (await c.listIndexes()).indexes?.map((i) => i.name) ?? [];
    if (!existing.includes(config.indexName)) {
      await c.createIndex({
        name: config.indexName,
        dimension: config.embedDim,
        metric: 'cosine',
        spec: { serverless: { cloud: 'aws', region: 'us-east-1' } },
        waitUntilReady: true,
      });
    }
    ready = true;
  }
  return c.index(config.indexName).namespace(name);
}

/** Embed strings with Pinecone's hosted model. inputType: 'passage' | 'query' */
export async function embed(texts, inputType) {
  const out = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const res = await client().inference.embed(config.embedModel, texts.slice(i, i + EMBED_BATCH), {
      inputType,
      truncate: 'END',
    });
    out.push(...(res.data ?? res).map((e) => e.values));
  }
  return out;
}

/** Replace everything in this namespace with the given chunks. */
export async function indexChunks(chunks, namespace) {
  const ns = await getNamespace(namespace);
  // Embed first, so a failed embedding call keeps the previous document
  const vectors = await embed(chunks.map((c) => c.text), 'passage');
  try { await ns.deleteAll(); } catch { /* namespace may not exist yet */ }
  const records = chunks.map((c, i) => ({
    id: `chunk-${i}`,
    values: vectors[i],
    metadata: { text: c.text, page: c.page, source: c.source ?? 'document' },
  }));
  for (let i = 0; i < records.length; i += UPSERT_BATCH) {
    await ns.upsert(records.slice(i, i + UPSERT_BATCH));
  }
  return records.length;
}

/** Embed the query and return the top-k matches: [{ score, text, page, source }] */
export async function search(query, k, namespace) {
  const ns = await getNamespace(namespace);
  const [vector] = await embed([query], 'query');
  const res = await ns.query({ vector, topK: k, includeMetadata: true });
  return (res.matches ?? []).map((m) => ({
    score: m.score,
    text: m.metadata.text,
    page: m.metadata.page,
    source: m.metadata.source,
  }));
}
