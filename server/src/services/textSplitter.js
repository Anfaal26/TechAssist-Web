const DEFAULT_CHUNK_SIZE = 500; // approx tokens
const DEFAULT_OVERLAP = 50; // approx tokens

// Rough approximation: 1 word ~ 1 token (matches original Java implementation)
function estimateTokens(text) {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function splitIntoSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function splitText(text, chunkSize = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_OVERLAP) {
  const sentences = splitIntoSentences(text);
  const chunks = [];
  let current = [];
  let currentTokens = 0;

  for (const sentence of sentences) {
    const sentenceTokens = estimateTokens(sentence);

    if (currentTokens + sentenceTokens > chunkSize && current.length > 0) {
      chunks.push(current.join(' '));

      // build overlap from the tail of the current chunk
      const overlapSentences = [];
      let overlapTokens = 0;
      for (let i = current.length - 1; i >= 0; i--) {
        overlapTokens += estimateTokens(current[i]);
        overlapSentences.unshift(current[i]);
        if (overlapTokens > overlap) break;
      }

      current = [...overlapSentences];
      currentTokens = estimateTokens(current.join(' '));
    }

    current.push(sentence);
    currentTokens += sentenceTokens;
  }

  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  return chunks;
}
