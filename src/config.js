import dotenv from 'dotenv';

dotenv.config();
dotenv.config({ path: '/etc/secrets/.env' }); // Render Secret File, if used

export const config = {
  pineconeKey: process.env.PINECONE_API_KEY,
  geminiKey: process.env.GEMINI_API_KEY,
  indexName: process.env.PINECONE_INDEX_NAME || 'rag-document-qa',
  namespace: process.env.PINECONE_NAMESPACE || 'node',
  embedModel: 'multilingual-e5-large', // same model as the Python pipeline
  embedDim: 1024,
  llmModel: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  chunkSize: 1000,
  chunkOverlap: 150,
  topK: Number(process.env.TOP_K || 4),
  minScore: Number(process.env.MIN_SCORE || 0),
  port: Number(process.env.PORT || 8000),
  uploadApiKey: process.env.UPLOAD_API_KEY || '',
};
