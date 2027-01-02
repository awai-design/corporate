// 表示する言語に合った文章を渡す。
// 部品の中では、次のように使う：
//   import { getText } from '../../i18n';
//   const t = getText(Astro.currentLocale).faq;
// Astro.currentLocale は、いまのページの言語。URL から Astro が決める（/ は ja、/en/ は en）。
import { ja, type Text } from './ja';
import { en } from './en';

export type Locale = 'ja' | 'en';

/* 切り替えのリンクに使う名前と、トップページの URL。言語の名前は、その言語で書く */
export const languages: Record<Locale, { name: string; home: string }> = {
  ja: { name: '日本語', home: '/' },
  en: { name: 'English', home: '/en/' },
};

export const toLocale = (value: string | undefined): Locale => (value === 'en' ? 'en' : 'ja');

const texts: Record<Locale, Text> = { ja, en };
export const getText = (locale: string | undefined) => texts[toLocale(locale)];

/*
  日本語と英語で、項目の名前と数がそろっているかを確かめる。
  そろっていなければビルドを止め、どこが足りないかを知らせる（訳し忘れたまま公開しないため）
*/
function checkSameShape(a: unknown, b: unknown, path: string) {
  if (typeof a !== typeof b) throw new Error(`英語の文章が日本語とそろっていません: ${path}`);
  if (typeof a !== 'object' || a === null || b === null) return;
  /* 改行の位置は言語ごとに違ってよいので、見出しや説明の行の配列は数を比べない */
  const lines = /\.(heading|problemsHeading|changesHeading|problem|result|method|description|note|outcome|deliverable|text|single|title)$/.test(path);
  if (lines) return;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    checkSameShape(left[key], right[key], `${path}.${key}`);
  }
}
checkSameShape(ja, en, 'en');
