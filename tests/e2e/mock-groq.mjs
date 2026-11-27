import { createServer } from 'node:http';

const evaluation = {
  concept: 'LLM vs AI Agent', score: 82, confidence: 0.9, understanding_level: 'mastered',
  correct_points: ['Tool feedback and goal-directed decisions'],
  missing_points: [],
  misconceptions: [{ statement: 'An agent always searches the web', explanation: 'Agents select tools based on the goal.' }],
  feedback: 'The answer explains why execution feedback matters.',
  recommended_action: 'Practice comparing tool outcomes with the current goal.',
};

createServer(async (request, response) => {
  if (request.url === '/health') {
    response.end('ready');
    return;
  }
  if (request.method !== 'POST' || request.url !== '/chat/completions') {
    response.writeHead(404).end();
    return;
  }
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const content = body.response_format
      ? JSON.stringify(evaluation)
      : 'An agent chooses tools based on a goal and adapts to their outputs.';
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({
      id: 'chatcmpl-playwright', object: 'chat.completion', created: 0, model: body.model,
      choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    }));
  } catch {
    response.writeHead(400).end();
  }
}).listen(3101, 'localhost');
