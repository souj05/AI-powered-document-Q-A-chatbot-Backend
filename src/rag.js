import { config } from './config.js';
import { search } from './pinecone.js';

async function generate(messages) {
  if (!config.geminiKey) throw new Error('GEMINI_API_KEY is not set');
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.geminiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.llmModel, messages }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    console.error(res.status, await res.text());
    throw new Error(`Gemini request failed (${res.status})`);
  }
  return (await res.json()).choices[0].message.content;
}

const SYSTEM = `Answer the question using ONLY the numbered context passages below.
If the answer isn't in the context, say you don't have enough information.
Cite the passages you used like [1] or [2][3].`;

/** Full RAG call: retrieve relevant chunks, then generate a grounded answer. */
export async function answerQuestion(question, { k = config.topK, namespace, history } = {}) {
  // Keep only well-formed recent turns from the client
  const past = (Array.isArray(history) ? history : [])
    .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string')
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  // Include the previous question so follow-ups ("and how often?") retrieve well
  const previous = past.filter((m) => m.role === 'user').at(-1)?.content ?? '';
  const hits = (await search(`${previous}\n${question}`.trim(), k, namespace)).filter((h) => h.score >= config.minScore);
  if (!hits.length) {
    return { answer: "I don't have enough information in the document to answer that.", sources: [] };
  }

  const context = hits.map((h, i) => `[${i + 1}] (page ${h.page})\n${h.text}`).join('\n\n');
  const answer = await generate([
    { role: 'system', content: SYSTEM },
    ...past,
    { role: 'user', content: `Context:\n${context}\n\nQuestion: ${question}` },
  ]);

  // Sources are plain strings, which is what the deployed frontend displays
  return { answer, sources: hits.map((h) => `(page ${h.page}) ${h.text}`) };
}
