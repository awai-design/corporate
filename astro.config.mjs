// Astro の設定ファイル。
// 公開の設定（Cloudflare）は wrangler.jsonc にある。
import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  // 本番のサイトの URL。正式な URL（canonical）やサイトマップを作るときの基準になる。
  // ドメインはまだつないでいないので、いまこの URL を開いてもこのサイトは出ない。
  // ※要確認: www の扱い。推奨は「www なしを正とし、www 付きは www なしへ転送する」
  site: 'https://awainc.jp',

  // 言語の設定。日本語は /、英語は /en/ に置く。
  // これを書くと、部品の中の Astro.currentLocale で、いまのページの言語がわかる
  i18n: {
    locales: ['ja', 'en'],
    defaultLocale: 'ja',
  },

  // フォントの設定（Astro のフォント機能）
  // ビルドのときに Google Fonts からフォントのファイルを取り寄せ、
  // 自分のサイトから配信する。表示のたびに Google へアクセスしなくて済む。
  // ページで使うには、レイアウトの <head> で <Font cssVariable="…" /> を置く。
  fonts: [
    {
      // 見出し用：しっぽり明朝
      provider: fontProviders.google(),
      name: 'Shippori Mincho',
      // この名前の CSS 変数が作られる。tokens.css で --font-heading に割り当てる
      cssVariable: '--font-mincho',
      // Figma で使っている太さだけを読み込む（ファイルを軽くするため）
      weights: [500],
      styles: ['normal'],
      // 読み込み中や読み込めなかったときの代わりの書体（明朝体の仲間）
      fallbacks: ['serif'],
    },
    {
      // 本文用：Noto Sans JP
      provider: fontProviders.google(),
      name: 'Noto Sans JP',
      cssVariable: '--font-sans',
      // 400 = 本文/Body・Small、500 = 本文/Label
      weights: [400, 500],
      styles: ['normal'],
      // 代わりの書体（ゴシック体の仲間）
      fallbacks: ['sans-serif'],
    },
  ],
});
