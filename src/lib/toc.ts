export interface TocItem {
  id: string;
  text: string;
  level: number;
  children: TocItem[];
}

type Heading = Pick<HTMLHeadingElement, 'tagName' | 'textContent' | 'id'>;

// Use the actual rendered headings so Markdown syntax, code fences and inline
// formatting cannot make the sidebar disagree with the document.
export function buildToc(headings: Iterable<Heading>, reservedIds: Iterable<string> = []): TocItem[] {
  const toc: TocItem[] = [];
  const parents: TocItem[] = [];
  const ids = new Set(reservedIds);

  for (const heading of headings) {
    const text = heading.textContent?.trim();
    if (!text) continue;

    const base = text.toLowerCase().replace(/\s+/g, '-');
    let id = base;
    let suffix = 2;
    while (ids.has(id)) id = `${base}-${suffix++}`;
    ids.add(id);
    heading.id = id;

    const level = Number(heading.tagName.slice(1));
    const item: TocItem = { id, text, level, children: [] };
    while (parents.length && parents.at(-1)!.level >= level) parents.pop();
    (parents.at(-1)?.children ?? toc).push(item);
    parents.push(item);
  }
  return toc;
}
