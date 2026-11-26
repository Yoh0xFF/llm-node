import * as cheerio from 'cheerio';

const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
};

export async function fetchWebsiteContents(url: string): Promise<string> {
  const response = await fetch(url, { headers });
  const doc = cheerio.load(await response.text());

  const title = doc('title').first().text() || 'No title found';

  const body = doc('body');
  if (body.length === 0) return title + '\n\n';
  body.find('script, style, img, input').remove();

  const parts: string[] = [];
  const walk = (nodes: ReturnType<typeof body.contents>) => {
    nodes.each((_, node) => {
      if (node.type === 'text') {
        const trimmed = doc(node).text().trim();
        if (trimmed) parts.push(trimmed);
      } else if (node.type === 'tag') {
        walk(doc(node).contents());
      }
    });
  };
  walk(body.contents());
  const text = parts.join('\n');

  return (title + '\n\n' + text).slice(0, 2000);
}

export async function fetchWebsiteLinks(url: string): Promise<string[]> {
  const response = await fetch(url, { headers });
  const doc = cheerio.load(await response.text());
  return doc('a')
    .map((_, a) => doc(a).attr('href'))
    .get()
    .filter((link): link is string => Boolean(link));
}
