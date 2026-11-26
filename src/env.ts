// Load environment variables from the project's .env file.
// Import this module first so the env is populated before other modules run.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({
  path: path.resolve(here, '../.env'),
  override: true,
  quiet: true,
});
