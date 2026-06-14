import express from 'express';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { createEmbedding, createChatCompletion } from '../services/openaiService.js';
import { searchSimilarChunks } from '../services/vectorStore.js';

const router = express.Router();
router.use(requireAuth);

const SYSTEM_PROMPT =
  'You are a helpful technical assistant in a knowledge base system. ' +
  'Answer the user using the provided context when relevant. ' +
  'If you use information from the context, cite it using [1], [2], etc. matching the source order given. ' +
  'If the context does not contain the answer, say so and answer from general knowledge.';

// List sessions for the current user
router.get('/sessions', async (req, res) => {
  const result = await db.execute({
    sql: 'SELECT id, title, created_at FROM chat_sessions WHERE user_id = ? ORDER BY created_at DESC',
    args: [req.user.id],
  });
  res.json({ sessions: result.rows });
});

// Create a new session
router.post('/sessions', async (req, res) => {
  const title = req.body.title || 'New chat';
  const result = await db.execute({
    sql: 'INSERT INTO chat_sessions (user_id, title) VALUES (?, ?)',
    args: [req.user.id, title],
  });
  res.status(201).json({ session: { id: Number(result.lastInsertRowid), title } });
});

// Get messages for a session
router.get('/sessions/:id/messages', async (req, res) => {
  const sessionResult = await db.execute({
    sql: 'SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?',
    args: [req.params.id, req.user.id],
  });
  const session = sessionResult.rows[0];
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const messagesResult = await db.execute({
    sql: 'SELECT id, sender, content, sources, created_at FROM messages WHERE session_id = ? ORDER BY id ASC',
    args: [req.params.id],
  });
  const messages = messagesResult.rows.map((m) => ({ ...m, sources: m.sources ? JSON.parse(m.sources) : [] }));

  res.json({ session, messages });
});

// Send a message -> RAG pipeline
router.post('/sessions/:id/messages', async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Message content is required' });
  }

  const sessionResult = await db.execute({
    sql: 'SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?',
    args: [req.params.id, req.user.id],
  });
  const session = sessionResult.rows[0];
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  await db.execute({
    sql: 'INSERT INTO messages (session_id, sender, content) VALUES (?, ?, ?)',
    args: [req.params.id, 'USER', content],
  });

  try {
    const queryEmbedding = await createEmbedding(content);
    const matches = await searchSimilarChunks(queryEmbedding, 4);

    const contextBlock = matches
      .map((m, i) => `[${i + 1}] (from "${m.document_title}"): ${m.content}`)
      .join('\n\n');

    const historyResult = await db.execute({
      sql: 'SELECT sender, content FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT 6',
      args: [req.params.id],
    });
    const history = [...historyResult.rows].reverse();

    const chatMessages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...(contextBlock
        ? [{ role: 'system', content: `Context from knowledge base:\n${contextBlock}` }]
        : []),
      ...history.map((m) => ({ role: m.sender === 'USER' ? 'user' : 'assistant', content: m.content })),
    ];

    const reply = await createChatCompletion(chatMessages);

    const sources = matches.map((m, i) => ({
      index: i + 1,
      documentId: m.document_id,
      documentTitle: m.document_title,
      chunkIndex: m.chunk_index,
      similarity: Math.round(m.similarity * 1000) / 1000,
      excerpt: m.content.slice(0, 200),
    }));

    await db.execute({
      sql: 'INSERT INTO messages (session_id, sender, content, sources) VALUES (?, ?, ?, ?)',
      args: [req.params.id, 'AI', reply, JSON.stringify(sources)],
    });

    // Auto-title new sessions from the first message
    if (session.title === 'New chat') {
      const title = content.slice(0, 50);
      await db.execute({ sql: 'UPDATE chat_sessions SET title = ? WHERE id = ?', args: [title, session.id] });
    }

    res.json({ reply, sources });
  } catch (err) {
    await db.execute({
      sql: 'INSERT INTO messages (session_id, sender, content) VALUES (?, ?, ?)',
      args: [req.params.id, 'AI', `Sorry, something went wrong: ${err.message}`],
    });
    res.status(500).json({ error: err.message });
  }
});

router.delete('/sessions/:id', async (req, res) => {
  const result = await db.execute({
    sql: 'SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?',
    args: [req.params.id, req.user.id],
  });
  if (!result.rows[0]) {
    return res.status(404).json({ error: 'Session not found' });
  }
  await db.execute({ sql: 'DELETE FROM chat_sessions WHERE id = ?', args: [req.params.id] });
  res.json({ success: true });
});

export default router;
