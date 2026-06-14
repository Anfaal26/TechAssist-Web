import db from '../db/index.js';

const MIN_SIMILARITY = 0.5;

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function insertChunks(documentId, chunks) {
  const statements = chunks.map((row, index) => ({
    sql: 'INSERT INTO chunks (document_id, chunk_index, content, embedding) VALUES (?, ?, ?, ?)',
    args: [documentId, index, row.content, JSON.stringify(row.embedding)],
  }));
  await db.batch(statements, 'write');
}

// Searches across all documents the user has access to (all docs, single-tenant KB)
export async function searchSimilarChunks(queryEmbedding, topK = 4) {
  const result = await db.execute(
    `SELECT chunks.id, chunks.content, chunks.embedding, chunks.chunk_index,
            documents.id as document_id, documents.title as document_title
     FROM chunks
     JOIN documents ON documents.id = chunks.document_id`
  );

  const scored = result.rows.map((row) => ({
    ...row,
    embedding: undefined,
    similarity: cosineSimilarity(queryEmbedding, JSON.parse(row.embedding)),
  }));

  return scored
    .filter((row) => row.similarity >= MIN_SIMILARITY)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}
