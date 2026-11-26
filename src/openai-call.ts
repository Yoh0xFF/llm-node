// First OpenAI calls: a hello message and a simple math question.
//   npm run call
import './env.js'; // must be first: loads .env before other modules read process.env
import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

const MODEL = 'gpt-6-luna';
const openai = new OpenAI();

export async function sayHello() {
  const message = 'Hello, GPT! This is my first ever message to you! Hi!';
  const messages: ChatCompletionMessageParam[] = [
    { role: 'user', content: message },
  ];
  console.log(messages);

  const response = await openai.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'none',
    messages,
  });
  console.log(response.choices[0].message.content);
}

export async function simpleMath() {
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: 'You are a helpful assistant' },
    { role: 'user', content: 'What is 2 + 2?' },
  ];

  const response = await openai.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'none',
    messages,
  });
  console.log(response.choices[0].message.content);
}

async function main() {
  await sayHello();
  await simpleMath();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
