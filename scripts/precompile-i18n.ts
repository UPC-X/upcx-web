import ts from 'typescript';
import { baseCompile } from '@intlify/message-compiler';
import type { Plugin } from 'vite';

/** The existing TS message catalogs stay editable; only production emits compact Intlify ASTs. */
export function precompileI18n(): Plugin {
  return {
    name: 'upcx-precompile-i18n',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const path = id.replaceAll('\\', '/').split('?')[0]!;
      if (
        !/\/src\/(?:i18n\/|preview\/(?:messages|\w+Messages)\.ts$)/.test(path) ||
        !path.endsWith('.ts') ||
        path.endsWith('.spec.ts')
      )
        return;
      const source = ts.createSourceFile(
        path,
        code,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TS,
      );
      const edits = new Map<number, { end: number; value: string }>();
      function unwrap(node: ts.Expression): ts.Expression {
        return ts.isAsExpression(node) ||
          ts.isParenthesizedExpression(node) ||
          ts.isSatisfiesExpression(node)
          ? unwrap(node.expression)
          : node;
      }
      function messages(node: ts.Expression) {
        const value = unwrap(node);
        if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
          const { ast } = baseCompile(value.text, {
            jit: true,
            minify: true,
            optimize: true,
            location: false,
          });
          edits.set(value.getStart(source), { end: value.end, value: JSON.stringify(ast) });
        } else if (ts.isObjectLiteralExpression(value)) {
          for (const property of value.properties) {
            if (ts.isPropertyAssignment(property)) messages(property.initializer);
          }
        } else if (ts.isArrayLiteralExpression(value)) {
          for (const item of value.elements) messages(item);
        }
      }
      function visit(node: ts.Node) {
        if (
          ts.isVariableDeclaration(node) &&
          ts.isIdentifier(node.name) &&
          ['es', 'en'].includes(node.name.text) &&
          node.initializer
        )
          messages(node.initializer);
        if (ts.isExportAssignment(node)) messages(node.expression);
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === 'mergeLocaleMessage' &&
          node.arguments[1]
        )
          messages(node.arguments[1]);
        ts.forEachChild(node, visit);
      }
      visit(source);
      if (!edits.size) return;
      let result = code;
      for (const [start, edit] of [...edits].sort(([a], [b]) => b - a)) {
        result = result.slice(0, start) + edit.value + result.slice(edit.end);
      }
      return { code: result, map: null };
    },
  };
}
