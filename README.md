# Node.js RAG Backend

Node.js/Express implementation of the same RAG pipeline: **Pinecone** (vector DB + hosted
`multilingual-e5-large` embeddings) and **Gemini** (LLM). Same endpoints as the Python API.

```bash
# run from the repo folder
npm install
cp .env.example .env        # add PINECONE_API_KEY and GEMINI_API_KEY
npm start                   # http://localhost:8000
```

| Method | Path | Description |
|---|---|---|
| POST | `/upload` | Multipart PDF (`file`) -> chunk, embed, index into Pinecone |
| POST | `/ask` | `{"question": "...", "k": 4}` -> answer + source passages (with page numbers) |
| GET | `/health` | Health check |

```bash
curl -F "file=@sample_manual.pdf" http://localhost:8000/upload
curl -X POST http://localhost:8000/ask -H "Content-Type: application/json" \
     -d '{"question":"What is the main point of this document?"}'
```

Or index from the terminal: `npm run ingest -- sample_manual.pdf`

**Per-user isolation:** vectors live in a Pinecone namespace (default `node`). Send an
`x-namespace` header (or `namespace` in the body) so different users don't overwrite each other.
