// Company brochure generator: scrapes a website and writes a markdown brochure.
//   npm run brochure
import './env.js'; // must be first: loads .env before other modules read process.env
import OpenAI from 'openai';
import { fetchWebsiteContents, fetchWebsiteLinks } from './website-scraper.js';

const MODEL = 'gpt-6-luna';
const openai = new OpenAI();

const linksSystemPrompt = `
You are provided with a list of links found on a webpage.
You are able to decide which of the links would be most relevant to include in a brochure about the company,
such as links to an About page, or a Company page, or Careers/Jobs pages.
You should respond in JSON as in this example:

{
    "links": [
        {"type": "about page", "url": "https://full.url/goes/here/about"},
        {"type": "careers page", "url": "https://another.full.url/careers"}
    ]
}`;

async function buildLinksUserPrompt(url: string): Promise<string> {
  const links = await fetchWebsiteLinks(url);

  return `
  Here is the list of links on the website ${url} -
  Please decide which of these are relevant web links for a brochure about the company, 
  respond with the full https URL in JSON format.
  Do not include Terms of Service, Privacy, email links.
  
  Links (some might be relative links):
  ${links.join('\n')}
  `;
}

async function selectRelevantLinks(url: string): Promise<{
  links: Array<{ type: string; url: string }>;
}> {
  const userPrompt = await buildLinksUserPrompt(url);

  const response = await openai.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'none',
    messages: [
      { role: 'system', content: linksSystemPrompt },
      { role: 'user', content: userPrompt },
    ],
    response_format: { type: 'json_object' },
  });

  const result = response.choices[0].message.content;
  if (result == null) return { links: [] };
  return JSON.parse(result);
}

async function fetchPageAndAllRelevantLinks(url: string): Promise<string> {
  const content = await fetchWebsiteContents(url);
  const relevantLinks = await selectRelevantLinks(url);

  let result = `## Landing Page:\n\n${content}\n\n`;
  result += `## Relevant Links:\n\n`;
  for (const { type, url } of relevantLinks.links) {
    result += `### Link: ${type}\n\n`;
    const linkContent = await fetchWebsiteContents(url);
    result += `${linkContent}\n\n`;
  }

  return result;
}

const brochureSystemPrompt = `
You are an assistant that analyzes the contents of several relevant pages from a company website
and creates a short brochure about the company for prospective customers, investors and recruits.
Respond in markdown without code blocks.
Include details of company culture, customers and careers/jobs if you have the information.
`;

async function buildBrochureUserPrompt(companyName: string, url: string) {
  let content = await fetchPageAndAllRelevantLinks(url);
  content = content.substring(0, 5000);

  return `
  You are looking at a company called: ${companyName}
  Here are the contents of its landing page and other relevant pages;
  use this information to build a short brochure of the company in markdown without code blocks.
  
  ${content}
  `;
}

export async function createBrochure(companyName: string, url: string) {
  const userPrompt = await buildBrochureUserPrompt(companyName, url);

  const response = await openai.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'none',
    messages: [
      { role: 'system', content: brochureSystemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  console.log(response.choices[0].message.content ?? '');
}

export async function createBrochureWithStream(
  companyName: string,
  url: string
) {
  const userPrompt = await buildBrochureUserPrompt(companyName, url);

  const stream = openai.chat.completions.stream({
    model: MODEL,
    reasoning_effort: 'none',
    messages: [
      { role: 'system', content: brochureSystemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  stream.on('content', (delta, _) => process.stdout.write(delta));

  await stream.finalContent();
}

async function main() {
  await createBrochureWithStream('HuggingFace', 'https://huggingface.co');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
