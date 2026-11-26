// Day5: multimodal assistant with a Deep Chat web UI, standing in for gr.Blocks.
//   npm run airline:web  ->  http://localhost:7860
import './env.js'; // must be first: loads .env before other modules read process.env
import http from 'node:http';
import {
  artist,
  chat,
  seedPrices,
  talker,
  type ChatTurn,
} from './openai-airline.js';

const PORT = Number(process.env.PORT ?? 7860);

// ---------------------------------------------------------------------------
// Page: Deep Chat on the left, generated image on the right, voice below.
// ---------------------------------------------------------------------------

const indexHtml = /* html */ `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FlightAI</title>
    <script
      type="module"
      src="https://unpkg.com/deep-chat@2.5.1/dist/deepChat.bundle.js"
    ></script>
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: system-ui, sans-serif;
        margin: 0;
        padding: 16px;
        background: #f5f5f7;
        color: #222;
      }
      .row { display: flex; gap: 16px; margin-bottom: 16px; }
      .panel {
        flex: 1;
        min-width: 0;
        height: 500px;
        background: #fff;
        border: 1px solid #ddd;
        border-radius: 8px;
      }
      #image {
        display: flex;
        align-items: center;
        justify-content: center;
        color: #999;
        overflow: hidden;
      }
      #image img { max-width: 100%; max-height: 100%; }
      audio { width: 100%; }
      @media (max-width: 700px) {
        .row { flex-direction: column; }
        .panel { flex: none; height: 400px; }
      }
    </style>
  </head>
  <body>
    <div class="row">
      <!-- By default Deep Chat only sends the newest message; maxMessages makes
           it send the last 50 so the model sees the conversation. -->
      <deep-chat
        id="chat"
        class="panel"
        connect='{"url": "/api/chat", "method": "POST"}'
        requestBodyLimits='{"maxMessages": 50}'
        introMessage='{"text": "Hi! I am the FlightAI assistant. Ask me about ticket prices."}'
        textInput='{"placeholder": {"text": "Chat with our AI Assistant..."}}'
        chatStyle='{"width": "100%", "height": "100%", "border": "none", "borderRadius": "8px"}'
      ></deep-chat>
      <div id="image" class="panel">No image yet</div>
    </div>
    <audio id="audio" controls autoplay></audio>

    <script type="module">
      const chat = document.getElementById('chat');

      // The server returns { text, audio, image }. Deep Chat only needs the text;
      // the voice and the picture go to the panels beside it, like the Gradio app.
      chat.responseInterceptor = (response) => {
        if (response.audio) {
          document.getElementById('audio').src =
            'data:audio/mpeg;base64,' + response.audio;
        }
        if (response.image) {
          document.getElementById('image').innerHTML =
            '<img alt="Generated destination image" src="data:image/png;base64,' +
            response.image +
            '" />';
        }
        return response.error
          ? { error: response.error }
          : { text: response.text };
      };
    </script>
  </body>
</html>
`;

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

// What Deep Chat POSTs: the conversation, with "ai" for the assistant.
interface DeepChatRequest {
  messages: Array<{ role: 'user' | 'ai'; text?: string }>;
}

function toHistory({ messages }: DeepChatRequest): ChatTurn[] {
  return messages
    .filter((m) => m.text)
    .map((m) => ({
      role: m.role === 'ai' ? 'assistant' : 'user',
      content: m.text!,
    }));
}

// Same idea as the notebook's chat(history) -> (history, voice, image), except
// Deep Chat keeps the history itself, so we only return the new reply.
async function handleChat(history: ChatTurn[]) {
  const { reply, cities } = await chat(history);

  // Audio and image are independent, so generate them in parallel.
  const [voice, image] = await Promise.all([
    talker(reply),
    cities.length ? artist(cities[0]) : Promise.resolve(null),
  ]);

  return { text: reply, audio: voice.toString('base64'), image };
}

async function readJson(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(indexHtml);
      return;
    }
    if (req.method === 'POST' && req.url === '/api/chat') {
      const body = (await readJson(req)) as DeepChatRequest;
      try {
        sendJson(res, 200, await handleChat(toHistory(body)));
      } catch (err) {
        // Deep Chat shows { error } as an error bubble in the chat.
        console.error(err);
        sendJson(res, 200, { error: String(err) });
      }
      return;
    }
    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: String(err) });
  }
});

seedPrices();
server.listen(PORT, '127.0.0.1', () => {
  console.log(`FlightAI running on http://localhost:${PORT}`);
});
