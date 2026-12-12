import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(file)
      : /\.[jt]sx?$/.test(entry.name)
        ? [file]
        : [];
  });
}

describe('general UI icon import policy', () => {
  it.each([
    'packages/chatkit-primitives/src',
    'packages/chatkit-ui/src',
    'packages/chatkit-ui/dev',
    'packages/chatkit-widgets/src',
  ])(
    'keeps %s on the shared, statically imported rounded provider',
    (directory) => {
      const files = sourceFiles(join(root, directory));
      expect(files.length).toBeGreaterThan(0);
      const violations: string[] = [];
      for (const file of files) {
        const source = ts.createSourceFile(
          file,
          readFileSync(file, 'utf8'),
          ts.ScriptTarget.Latest,
          true,
        );
        for (const statement of source.statements) {
          if (
            (!ts.isImportDeclaration(statement) &&
              !ts.isExportDeclaration(statement)) ||
            !statement.moduleSpecifier ||
            !ts.isStringLiteral(statement.moduleSpecifier)
          )
            continue;
          const module = statement.moduleSpecifier.text;
          if (
            module === 'lucide-react' ||
            module === '@hugeicons/core-free-icons'
          ) {
            violations.push(`${relative(root, file)}: ${module}`);
          }
        }
      }
      expect(violations).toEqual([]);
    },
  );
});
