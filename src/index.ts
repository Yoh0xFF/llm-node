import './env.js'; // must be first: loads .env before other modules read process.env
import { createBrochureWithStream } from './openai-brochure.js';

async function main() {
  await createBrochureWithStream('HuggingFace', 'https://huggingface.co');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
