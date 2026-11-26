# llm-node

OpenAI API examples in Node.js and TypeScript, worked through alongside an LLM engineering course.

Each example runs on its own with its own script:

| Script                | File                                                     | What it does                                                           |
| --------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm run call`        | [`src/openai-call.ts`](src/openai-call.ts)               | First API calls: a hello message and a simple math question.           |
| `npm run brochure`    | [`src/openai-brochure.ts`](src/openai-brochure.ts)       | Scrapes huggingface.co and streams a short company brochure.           |
| `npm run airline:cli` | [`src/openai-airline-cli.ts`](src/openai-airline-cli.ts) | FlightAI airline assistant in the terminal (below).                    |
| `npm run airline:web` | [`src/openai-airline-web.ts`](src/openai-airline-web.ts) | FlightAI airline assistant as a web app with voice and images (below). |

## FlightAI airline assistant

A customer-support assistant for a made-up airline called FlightAI. It answers questions in one short sentence, and uses **tools** to look up and change ticket prices stored in a local SQLite database. The web version also **speaks** each reply and **draws a picture** of the destination city.

This is the Node version of the course's week 2 day 4 and day 5 Python notebooks. Python's Gradio is replaced by a terminal chat and a [Deep Chat](https://deepchat.dev) web page.

### What it can do

| Ask something like                           | What happens                                                        |
| -------------------------------------------- | ------------------------------------------------------------------- |
| "How much is a ticket to Paris?"             | The model calls `get_ticket_price` and answers from the database.   |
| "How much are tickets to London and Tokyo?"  | The model calls the tool twice in a single reply.                   |
| "Set the price of a ticket to Berlin to 499" | The model calls `set_ticket_price`, which adds or updates the city. |
| Anything else                                | The model answers directly, and says so if it doesn't know.         |

When a tool call mentions a city, the web version also generates a pop-art image of it.

### Requirements

- **Node.js 22 or later.** The `openai` package requires it, and `.npmrc` sets `engine-strict=true`, so installing on older versions fails. With nvm, run `nvm use` (it reads `.nvmrc`).
- **An OpenAI API key.**

### Setup

```bash
nvm use
npm install
cp .env.example .env   # then put your key in .env: OPENAI_API_KEY=sk-...
```

### Run it

**Terminal chat** (the day 4 version):

```bash
npm run airline:cli
```

Type a question and press Enter. Type `exit` or press Ctrl+D to quit.

**Web app** (the day 5 version, with voice and images):

```bash
npm run airline:web
```

Then open <http://localhost:7860>. To use another port, set `PORT`, e.g. `PORT=7870 npm run airline:web`. The server listens on `127.0.0.1` only.

### Cost

Every message is a chat completion. The web app adds:

- A **voice reply** (`gpt-4o-mini-tts`) for every message.
- An **image** (`gpt-image-1-mini`) whenever a tool call mentions a city: about **3 cents each**.

The terminal chat makes text calls only.

### How it works

```
user message
    │
    ▼
chat(history) ──► OpenAI chat completion (with tools)
    ▲                    │
    │      finish_reason == "tool_calls"?
    │          yes │                │ no
    │              ▼                ▼
    └── run the tools, append    reply text
        their results to the     (+ voice and image, web only)
        messages, call again
```

1. `chat()` sends the system prompt, the conversation so far, and the tool definitions.
2. If the model asks for tools, `handleToolCalls()` runs each one against SQLite and adds the results to the conversation as `tool` messages.
3. That repeats until the model returns a normal reply, so it can chain several rounds of tool calls.
4. The web server then generates the voice reply and, if a city came up, the image, both at the same time.

The web page sends the conversation (the last 50 messages) to `POST /api/chat` on every message. The server replies with `{ text, audio, image }`. Deep Chat shows the text, and the page puts the image and the audio, which plays automatically, beside the chat.

### Files

| File                                                     | What's in it                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [`src/openai-airline.ts`](src/openai-airline.ts)         | Shared code: the SQLite prices table, the tool definitions and dispatcher, the chat loop, and image and voice generation. |
| [`src/openai-airline-cli.ts`](src/openai-airline-cli.ts) | The terminal chat.                                                                                                        |
| [`src/openai-airline-web.ts`](src/openai-airline-web.ts) | The web server and the Deep Chat page (the HTML is inline).                                                               |

Ticket prices live in `prices.db` in the project root (git-ignored). It's created on first run and seeded with London $799, Paris $899, Tokyo $1420 and Sydney $2999. Seeding runs every time either app starts, so those four prices reset; cities you add yourself are kept.

### Adding a tool

1. Write the function in `src/openai-airline.ts`.
2. Describe it in the `tools` array (name, description, JSON Schema for its arguments).
3. Add a `case` for it in `runTool()`.

The model decides when to call it based on the description, so make that clear and specific.

### Troubleshooting

- **`NODE_MODULE_VERSION` error from `better_sqlite3.node`**: you're running a different Node version from the one `better-sqlite3` was installed with. Run `nvm use`, or reinstall it with `npm rebuild better-sqlite3`.
- **`EADDRINUSE` on port 7860**: something else is using the port (a Gradio notebook, for example). Stop it or start with another `PORT`.
- **No sound in the browser**: browsers can block autoplay until you've interacted with the page. Press play on the audio player.
