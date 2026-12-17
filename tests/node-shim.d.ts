/**
 * The browser-half tests run under jsdom and the repository intentionally ships
 * no @types/node. This one declaration is all the CSS regression test needs to
 * read the stylesheet source from disk under Vitest.
 */
declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: 'utf8'): string
}
