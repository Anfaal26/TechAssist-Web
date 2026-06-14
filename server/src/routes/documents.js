import express from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { splitText } from '../services/textSplitter.js';
import { createEmbedding } from '../services/openaiService.js';
import { insertChunks } from '../services/vectorStore.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth);

router.get('/', async (req, res) => {
  const result = await db.execute(
    `SELECT documents.id, documents.title, documents.created_at, users.name as owner_name,
            (SELECT COUNT(*) FROM chunks WHERE chunks.document_id = documents.id) as chunk_count
     FROM documents
     JOIN users ON users.id = documents.owner_id
     ORDER BY documents.created_at DESC`
  );
  res.json({ documents: result.rows });
});

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { originalname, mimetype, buffer } = req.file;
  let text;

  try {
    if (mimetype === 'application/pdf' || originalname.toLowerCase().endsWith('.pdf')) {
      const parsed = await pdfParse(buffer);
      text = parsed.text;
    } else {
      text = buffer.toString('utf-8');
    }
  } catch (err) {
    return res.status(400).json({ error: `Failed to read file: ${err.message}` });
  }

  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Document appears to be empty' });
  }

  const chunkTexts = splitText(text);
  if (chunkTexts.length === 0) {
    return res.status(400).json({ error: 'Document could not be split into chunks' });
  }

  try {
    const docResult = await db.execute({
      sql: 'INSERT INTO documents (title, owner_id) VALUES (?, ?)',
      args: [originalname, req.user.id],
    });
    const documentId = Number(docResult.lastInsertRowid);

    const chunks = [];
    for (const content of chunkTexts) {
      const embedding = await createEmbedding(content);
      chunks.push({ content, embedding });
      // small delay to be gentle on rate limits
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    await insertChunks(documentId, chunks);

    res.status(201).json({
      document: { id: documentId, title: originalname, chunkCount: chunks.length },
    });
  } catch (err) {
    res.status(500).json({ error: `Failed to process document: ${err.message}` });
  }
});

router.delete('/:id', async (req, res) => {
  const result = await db.execute({ sql: 'SELECT * FROM documents WHERE id = ?', args: [req.params.id] });
  const doc = result.rows[0];
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }
  if (doc.owner_id !== req.user.id && req.user.role !== 'KBAdmin') {
    return res.status(403).json({ error: 'Not allowed to delete this document' });
  }

  await db.execute({ sql: 'DELETE FROM documents WHERE id = ?', args: [req.params.id] });
  res.json({ success: true });
});

export default router;
