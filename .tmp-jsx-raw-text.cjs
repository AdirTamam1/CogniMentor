const ts=require('typescript');
const fs=require('fs');
const path=require('path');
function walk(dir,out=[]){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(['node_modules','.git','android','ios','build','dist'].includes(e.name)) continue; const p=path.join(dir,e.name); if(e.isDirectory()) walk(p,out); else if(p.endsWith('.tsx')) out.push(p);} return out;}
function tagName(el){ if(!el) return ''; if(ts.isJsxElement(el)) return el.openingElement.tagName.getText(); if(ts.isJsxSelfClosingElement(el)) return el.tagName.getText(); return ''; }
function isTextTag(name){ return name==='Text' || name.endsWith('.Text'); }
function containsStringLiteral(expr){
  let found = false;
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (n.text.trim()) found = true;
    }
    ts.forEachChild(n, visit);
  };
  visit(expr);
  return found;
}
const issues=[];
for(const file of walk(process.cwd())){
  const src=fs.readFileSync(file,'utf8');
  const sf=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  function visit(node){
    if(ts.isJsxElement(node)){
      const tag=tagName(node);
      if(!isTextTag(tag)){
        for(const child of node.children){
          if(ts.isJsxText(child)){
            const t=child.getText().replace(/\s+/g,' ').trim();
            if(t){ const lc=ts.getLineAndCharacterOfPosition(sf,child.getStart()); issues.push(`${path.relative(process.cwd(),file)}:${lc.line+1} <${tag}> raw text: ${JSON.stringify(t)}`); }
          } else if(ts.isJsxExpression(child) && child.expression){
            const e=child.expression;
            if(ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)){
              const t=e.text.trim(); if(t){ const lc=ts.getLineAndCharacterOfPosition(sf,child.getStart()); issues.push(`${path.relative(process.cwd(),file)}:${lc.line+1} <${tag}> string expr: ${JSON.stringify(t)}`); }
            } else {
              const safeKinds = new Set([
                ts.SyntaxKind.NullKeyword,
                ts.SyntaxKind.TrueKeyword,
                ts.SyntaxKind.FalseKeyword,
                ts.SyntaxKind.ConditionalExpression,
                ts.SyntaxKind.BinaryExpression,
                ts.SyntaxKind.CallExpression,
                ts.SyntaxKind.JsxElement,
                ts.SyntaxKind.JsxSelfClosingElement,
                ts.SyntaxKind.JsxFragment,
                ts.SyntaxKind.ParenthesizedExpression,
                ts.SyntaxKind.ArrayLiteralExpression,
                ts.SyntaxKind.ObjectLiteralExpression,
              ]);
              if (ts.isBinaryExpression(e) && containsStringLiteral(e)) {
                const lc=ts.getLineAndCharacterOfPosition(sf,child.getStart());
                issues.push(`${path.relative(process.cwd(),file)}:${lc.line+1} <${tag}> binary-with-string: ${e.getText().slice(0, 120)}`);
              } else if (!safeKinds.has(e.kind)) {
                const lc=ts.getLineAndCharacterOfPosition(sf,child.getStart());
                issues.push(`${path.relative(process.cwd(),file)}:${lc.line+1} <${tag}> expr(${ts.SyntaxKind[e.kind]}): ${e.getText().slice(0, 120)}`);
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(sf);
}
console.log(issues.join('\n'));
