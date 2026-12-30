import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { loadAndChunkPdf } from './pdf.js';
import { indexChunks } from './pinecone.js';
import { answerQuestion } from './rag.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {            // simple CORS (tighten origin for production)
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-api-key, x-namespace',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const nsOf = (req) => req.get('x-namespace') || req.body?.namespace || config.namespace;

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Shows only whether each key is set, never its value
app.get('/env-check', (_req, res) =>
  res.json({ PINECONE_API_KEY: !!config.pineconeKey, GEMINI_API_KEY: !!config.geminiKey }));

// Upload a PDF (multipart field "file") -> chunk, embed, index
app.post('/upload', upload.single('file'), async (req, res) => {
  if (config.uploadApiKey && req.get('x-api-key') !== config.uploadApiKey) {
    return res.status(401).json({ detail: 'Invalid or missing x-api-key.' });
  }
  if (!req.file || !/\.pdf$/i.test(req.file.originalname)) {
    return res.status(400).json({ detail: 'Upload a PDF in the "file" field.' });
  }
  try {
    const chunks = await loadAndChunkPdf(req.file.buffer);
    if (!chunks.length) {
      return res.status(422).json({ detail: 'No extractable text found (scanned PDF?).' });
    }
    chunks.forEach((c) => (c.source = req.file.originalname));
    const count = await indexChunks(chunks, nsOf(req));
    res.json({ status: 'indexed', chunks: count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ detail: err.message });
  }
});

// Ask a question: { "question": "...", "k": 4, "namespace": "optional" }
app.post('/ask', async (req, res) => {
  const { question, k, history } = req.body ?? {};
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ detail: '"question" (string) is required.' });
  }
  try {
    res.json(await answerQuestion(question, { k: Math.min(Math.max(parseInt(k, 10) || config.topK, 1), 10), history, namespace: nsOf(req) }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ detail: err.message });
  }
});

// Upload errors (e.g. file too large) as JSON instead of an HTML page
app.use((err, _req, res, _next) => {
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ detail: err.message });
});

app.listen(config.port, () => console.log(`Node RAG API listening on http://localhost:${config.port}`));
