// Day4: terminal chat, standing in for gr.ChatInterface.
//   npm run airline:cli
import './env.js'; // must be first: loads .env before other modules read process.env
import readline from 'node:readline/promises';
import { chat, seedPrices, type ChatTurn } from './openai-airline.js';

async function main() {
  seedPrices();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const history: ChatTurn[] = [];
  console.log('FlightAI assistant. Type "exit" to quit.\n');

  // `for await` queues typed lines while we wait on the API, and ends on Ctrl+D.
  rl.setPrompt('You: ');
  rl.prompt();
  for await (const line of rl) {
    const message = line.trim();
    if (message === 'exit') break;

    if (message) {
      history.push({ role: 'user', content: message });
      const { reply } = await chat(history);
      history.push({ role: 'assistant', content: reply });
      console.log(`FlightAI: ${reply}\n`);
    }
    rl.prompt();
  }

  rl.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
