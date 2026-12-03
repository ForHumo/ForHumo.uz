// Huquqim — qonun matnini moddalar bo'yicha bo'laklarga ajratish (lex.uz ingest uchun).

export type LawDocMeta = { code: string; title: string; edition: string; url: string };
export type LawChunk = {
  id: string;
  docCode: string;
  docTitle: string;
  article: string;
  edition: string;
  url: string;
  text: string;
};

const ARTICLE_RE = /^(\d+(?:-\d+)?)-modda\./gm;
const MAX_LEN = 3500;

export function splitArticles(text: string, doc: LawDocMeta): LawChunk[] {
  const starts: { index: number; article: string }[] = [];
  for (const m of text.matchAll(ARTICLE_RE)) starts.push({ index: m.index ?? 0, article: m[1] });

  const out: LawChunk[] = [];
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].index : text.length;
    const body = text.slice(s.index, end).trim();
    for (let p = 0, n = 1; p < body.length; p += MAX_LEN, n++) {
      out.push({
        id: n === 1 ? `${doc.code}-${s.article}` : `${doc.code}-${s.article}.${n}`,
        docCode: doc.code,
        docTitle: doc.title,
        article: s.article,
        edition: doc.edition,
        url: doc.url,
        text: body.slice(p, p + MAX_LEN),
      });
    }
  });
  return out;
}
