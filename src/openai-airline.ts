// FlightAI airline assistant (week2 day4 + day5): prices database, tools,
// the tool-calling chat loop, and image/voice generation.
import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionMessageToolCall,
  ChatCompletionTool,
  ChatCompletionToolMessageParam,
} from 'openai/resources/chat/completions';

const MODEL = 'gpt-6-luna';
const openai = new OpenAI();

// ---------------------------------------------------------------------------
// Prices database (day4: "import sqlite3" section)
// ---------------------------------------------------------------------------

const here = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.resolve(here, '../prices.db'));
db.exec(
  'CREATE TABLE IF NOT EXISTS prices (city TEXT PRIMARY KEY, price REAL)'
);

const selectPrice = db.prepare<[string], { price: number }>(
  'SELECT price FROM prices WHERE city = ?'
);
const upsertPrice = db.prepare<[string, number]>(
  'INSERT INTO prices (city, price) VALUES (?, ?) ON CONFLICT(city) DO UPDATE SET price = excluded.price'
);

function getTicketPrice(city: string): string {
  console.log(`DATABASE TOOL CALLED: Getting price for ${city}`);
  const row = selectPrice.get(city.toLowerCase());
  return row
    ? `Ticket price to ${city} is $${row.price}`
    : 'No price data available for this city';
}

function setTicketPrice(city: string, price: number): string {
  console.log(`DATABASE TOOL CALLED: Setting price for ${city} to ${price}`);
  upsertPrice.run(city.toLowerCase(), price);
  return `Ticket price to ${city} is now $${price}`;
}

export function seedPrices() {
  const ticketPrices: Record<string, number> = {
    london: 799,
    paris: 899,
    tokyo: 1420,
    sydney: 2999,
  };
  for (const [city, price] of Object.entries(ticketPrices)) {
    upsertPrice.run(city, price);
  }
}

// ---------------------------------------------------------------------------
// Tools (day4: price_function / handle_tool_calls)
// ---------------------------------------------------------------------------

const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_ticket_price',
      description: 'Get the price of a return ticket to the destination city.',
      parameters: {
        type: 'object',
        properties: {
          destination_city: {
            type: 'string',
            description: 'The city that the customer wants to travel to',
          },
        },
        required: ['destination_city'],
        additionalProperties: false,
      },
    },
  },
  // The day4 exercise: a tool to set the price of a ticket.
  {
    type: 'function',
    function: {
      name: 'set_ticket_price',
      description:
        'Set (create or update) the price of a return ticket to the destination city.',
      parameters: {
        type: 'object',
        properties: {
          destination_city: {
            type: 'string',
            description: 'The city whose ticket price should be set',
          },
          price: {
            type: 'number',
            description: 'The new price in US dollars',
          },
        },
        required: ['destination_city', 'price'],
        additionalProperties: false,
      },
    },
  },
];

function runTool(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case 'get_ticket_price':
      return getTicketPrice(String(args.destination_city));
    case 'set_ticket_price':
      return setTicketPrice(String(args.destination_city), Number(args.price));
    default:
      return `Unknown tool: ${name}`;
  }
}

// Handles every tool call in one assistant message (parallel tool calls).
// Also returns the cities mentioned, which day5 uses to pick an image to draw.
function handleToolCalls(toolCalls: ChatCompletionMessageToolCall[]) {
  const responses: ChatCompletionToolMessageParam[] = [];
  const cities: string[] = [];

  for (const toolCall of toolCalls) {
    if (toolCall.type !== 'function') continue;
    const args = JSON.parse(toolCall.function.arguments);
    if (typeof args.destination_city === 'string') {
      cities.push(args.destination_city);
    }
    responses.push({
      role: 'tool',
      content: runTool(toolCall.function.name, args),
      tool_call_id: toolCall.id,
    });
  }

  return { responses, cities };
}

// ---------------------------------------------------------------------------
// Chat loop (day4: final chat() with `while`)
// ---------------------------------------------------------------------------

const systemMessage = `
You are a helpful assistant for an Airline called FlightAI.
Give short, courteous answers, no more than 1 sentence.
Always be accurate. If you don't know the answer, say so.
`;

// The user/assistant turns of a conversation (what Gradio calls "history").
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export interface ChatResult {
  reply: string;
  cities: string[];
}

// `history` must end with the latest user message.
export async function chat(history: ChatTurn[]): Promise<ChatResult> {
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: systemMessage },
    ...history.map(({ role, content }) => ({ role, content })),
  ];
  const cities: string[] = [];

  let response = await openai.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'none',
    messages,
    tools,
  });

  // Keep going while the model asks for tools: it may chain calls one after another.
  while (response.choices[0].finish_reason === 'tool_calls') {
    const message = response.choices[0].message;
    const results = handleToolCalls(message.tool_calls ?? []);
    cities.push(...results.cities);
    messages.push(message);
    messages.push(...results.responses);
    response = await openai.chat.completions.create({
      model: MODEL,
      reasoning_effort: 'none',
      messages,
      tools,
    });
  }

  return { reply: response.choices[0].message.content ?? '', cities };
}

// ---------------------------------------------------------------------------
// Image and voice (day5: artist / talker)
// Price alert: each image costs about 3 cents.
// ---------------------------------------------------------------------------

// Returns a base64-encoded PNG.
export async function artist(city: string): Promise<string> {
  const response = await openai.images.generate({
    model: 'gpt-image-1-mini',
    prompt: `An image representing a vacation in ${city}, showing tourist spots and everything unique about ${city}, in a vibrant pop-art style`,
    size: '1024x1024',
    n: 1,
  });
  const b64 = response.data?.[0]?.b64_json;
  if (!b64) throw new Error('Image generation returned no data');
  return b64;
}

// Returns MP3 audio bytes.
export async function talker(message: string): Promise<Buffer> {
  const response = await openai.audio.speech.create({
    model: 'gpt-4o-mini-tts',
    voice: 'onyx', // Also try alloy or coral
    input: message,
  });
  return Buffer.from(await response.arrayBuffer());
}
