import { CORE_SCHEMA, load } from 'js-yaml';

// Keep the author's calendar day even if the timestamp crosses midnight in UTC.
function calendarDate(value: string): string {
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})(?=$|[Tt\s]\d{1,2}:)/.exec(value.trim());
  if (!parts) return value;
  const [, year, month, day] = parts;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

export const parseMarkdown = (content: string) => {
  // Only parse plain YAML front matter, never language-tagged blocks.
  const opening = /^\uFEFF?---[ \t]*(?:\r?\n|$)/.exec(content);
  if (!opening) return { metadata: null, content };

  const rest = content.slice(opening[0].length);
  const closing = /^---[ \t]*(?:\r?\n|$)/m.exec(rest);
  if (!closing) throw new Error('Missing closing --- for YAML front matter');

  // Let the build report malformed headers instead of publishing them as text.
  const data = load(rest.slice(0, closing.index), { schema: CORE_SCHEMA });
  const body = rest.slice(closing.index + closing[0].length);
  if (data == null) return { metadata: null, content: body };
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('YAML front matter must be a mapping');
  }
  const metadata = data as Record<string, unknown>;
  for (const key of ['date', 'updated', 'lastmod']) {
    if (typeof metadata[key] === 'string') {
      metadata[key] = calendarDate(metadata[key]);
    }
  }
  return { metadata, content: body };
};
