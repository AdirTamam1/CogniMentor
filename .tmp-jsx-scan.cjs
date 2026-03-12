const ts = require('typescript');
const fs = require('fs');
const path = require('path');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'android/build', 'server/dist', 'server/node_modules'].includes(entry.name)) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const files = walk(process.cwd());

function getTagName(node) {
  if (!node || !node.tagName) return '';
  return node.tagName.getText();
}

function nearestJsxParent(stack) {
  for (let i = stack.length - 1; i >= 0; i--) {
    const p = stack[i];
    if (ts.isJsxElement(p)) return getTagName(p.openingElement);
    if (ts.isJsxSelfClosingElement(p)) return getTagName(p);
    if (ts.isJsxFragment(p)) return 'Fragment';
  }
  return '';
}

function isTextTag(name) {
  return name === 'Text' || name.endsWith('.Text');
}

const issues = [];

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  function visit(node, stack) {
    const parentTag = nearestJsxParent(stack);

    if (ts.isJsxText(node)) {
      const text = node.getText();
      const trimmed = text.replace(/\s+/g, ' ').trim();
      if (trimmed && parentTag && !isTextTag(parentTag)) {
        const lc = ts.getLineAndCharacterOfPosition(sf, node.getStart());
        issues.push({ file, line: lc.line + 1, tag: parentTag, kind: 'JsxText', value: trimmed });
      }
    }

    if (ts.isJsxExpression(node) && node.expression && parentTag && !isTextTag(parentTag)) {
      const e = node.expression;
      const allowed = ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e) || ts.isConditionalExpression(e) || ts.isBinaryExpression(e) || ts.isCallExpression(e) || ts.isParenthesizedExpression(e) || ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e);
      if (!allowed) {
        const lc = ts.getLineAndCharacterOfPosition(sf, node.getStart());
        issues.push({ file, line: lc.line + 1, tag: parentTag, kind: 'JsxExpr', value: e.getText().slice(0, 120) });
      }
    }

    ts.forEachChild(node, c => visit(c, [...stack, node]));
  }

  visit(sf, []);
}

for (const i of issues) {
  console.log(`${path.relative(process.cwd(), i.file)}:${i.line} [${i.tag}] ${i.kind}: ${i.value}`);
}
