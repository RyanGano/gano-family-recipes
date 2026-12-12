// The one Node API the tests use (src/contrast.test.ts reads styles.css), so the
// project doesn't need all of @types/node. Vitest runs on Node, where it exists.
declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string;
}
