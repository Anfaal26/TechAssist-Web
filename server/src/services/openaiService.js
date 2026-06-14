const OPENAI_API_URL = 'https://api.openai.com/v1';

function getApiKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key || key === 'sk-your-key-here') {
    throw new Error('OPENAI_API_KEY is not configured on the server (.env)');
  }
  return key;
}

export async function createEmbedding(text) {
  const response = await fetch(`${OPENAI_API_URL}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
      input: text,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Embedding request failed: ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.data[0].embedding;
}

export async function createChatCompletion(messages, { temperature = 0.7, maxTokens = 500 } = {}) {
  const response = await fetch(`${OPENAI_API_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Chat completion request failed: ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
