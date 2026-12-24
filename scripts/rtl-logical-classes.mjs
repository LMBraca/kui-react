#!/usr/bin/env node
/**
 * Rewrites physical Tailwind direction utilities to logical ones, so a component mirrors under dir="rtl":
 *   ml/mr/pl/pr → ms/me/ps/pe, left/right/start/end → inset-s/inset-e, text-left/right → text-start/end,
 *   float/clear-left/right → -start/-end, border-l/r → border-s/e, rounded-l/r/tl/tr/bl/br → rounded-s/e/ss/se/es/ee,
 *   scroll-ml/mr/pl/pr → scroll-ms/me/ps/pe, origin-(top-|bottom-)left/right → an ltr: and an rtl: origin.
 * Only string literals and template parts are touched (TypeScript parser), never JSX text or code.
 * `left-1/2` / `right-1/2` stay physical in a file that centres with `translate-x-1/2`: centring is not a side.
 *
 *   node scripts/rtl-logical-classes.mjs [--check] [paths...]   (default: modules app libs; other paths are ignored)
 * --check lists what would change and exits 1 when anything would: the guard against new physical classes.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const args = process.argv.slice(2);
const check = args.includes('--check');
const roots = args.filter((a) => !a.startsWith('--'));
const SCOPE = ['modules', 'app', 'libs'];
// paths may be absolute (lint-staged); only components, pages and hooks are in scope
const ROOTS = roots.length
  ? roots.map((r) => path.relative(process.cwd(), path.resolve(r))).filter((r) => SCOPE.some((s) => r === s || r.startsWith(`${s}/`)))
  : SCOPE;

/** Files whose physical sides are deliberate: drawn geometry, code, or a control that is the same in every script. */
const { files: ALLOW_FILES, dirs: ALLOW_DIRS } = readAllow();
const allowed = (rel) => ALLOW_FILES.has(rel) || ALLOW_DIRS.some((d) => rel.startsWith(d));

function readAllow() {
  const file = path.resolve('scripts/rtl-physical.allow.json');
  if (!fs.existsSync(file)) return { files: new Set(), dirs: [] };
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  return { files: new Set(json.files ?? []), dirs: Object.keys(json.dirs ?? {}) };
}

const VALUE = String.raw`(?:\d+(?:\.\d+)?|\d+/\d+|px|full|auto|\[[^\]\s]+\]|\([^)\s]+\))`;
const ANY = String.raw`[\w./%#\[\]()-]+`;
const SIZE = String.raw`(?:none|xs|sm|md|lg|xl|2xl|3xl|4xl|full|\[[^\]\s]+\]|\([^)\s]+\))`;

/** [pattern on the utility without variants or "-" sign, replacement] */
const RULES = [
  [new RegExp(`^(scroll-)?m([lr])-(${VALUE})$`), (m) => `${m[1] ?? ''}m${m[2] === 'l' ? 's' : 'e'}-${m[3]}`],
  [new RegExp(`^(scroll-)?p([lr])-(${VALUE})$`), (m) => `${m[1] ?? ''}p${m[2] === 'l' ? 's' : 'e'}-${m[3]}`],
  [new RegExp(`^(left|right|start|end)-(${VALUE})$`), (m) => `inset-${m[1] === 'left' || m[1] === 'start' ? 's' : 'e'}-${m[2]}`],
  [/^text-(left|right)$/, (m) => `text-${m[1] === 'left' ? 'start' : 'end'}`],
  [/^(float|clear)-(left|right)$/, (m) => `${m[1]}-${m[2] === 'left' ? 'start' : 'end'}`],
  [new RegExp(`^border-([lr])(-${ANY})?$`), (m) => `border-${m[1] === 'l' ? 's' : 'e'}${m[2] ?? ''}`],
  [new RegExp(`^rounded-([tb]?)([lr])(-${SIZE})?$`), (m) => {
    const side = m[2] === 'l' ? 's' : 'e';
    const corner = m[1] === '' ? side : `${m[1] === 't' ? 's' : 'e'}${side}`;
    return `rounded-${corner}${m[3] ?? ''}`;
  }],
];

function mapToken(token, centres) {
  // variants (md:hover:) — the last ':' outside brackets
  let depth = 0;
  let cut = -1;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') depth--;
    else if (c === ':' && depth === 0) cut = i;
  }
  const variants = token.slice(0, cut + 1);
  let body = token.slice(cut + 1);
  // an explicit rtl:/ltr: variant is already direction-aware
  if (/(^|:)(rtl|ltr):/.test(variants)) return token;
  let bang = '';
  if (body.startsWith('!')) { bang = '!'; body = body.slice(1); }
  let tail = '';
  if (body.endsWith('!')) { tail = '!'; body = body.slice(0, -1); }
  let neg = '';
  if (body.startsWith('-')) { neg = '-'; body = body.slice(1); }
  if (centres && /^(left|right)-(1\/2|\[50%\])$/.test(body)) return token;
  // transform-origin has no logical keyword: one origin per direction
  const origin = !neg && body.match(/^origin-((?:top-|bottom-)?)(left|right)$/);
  if (origin) {
    const mirror = origin[2] === 'left' ? 'right' : 'left';
    return `${variants}ltr:${bang}origin-${origin[1]}${origin[2]}${tail} ${variants}rtl:${bang}origin-${origin[1]}${mirror}${tail}`;
  }
  for (const [re, fn] of RULES) {
    const m = body.match(re);
    if (m) return `${variants}${bang}${neg}${fn(m)}${tail}`;
  }
  return token;
}

function mapText(text, centres) {
  return text.replace(/[^\s'"`]+/g, (tok) => mapToken(tok, centres));
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  const st = fs.statSync(dir);
  if (st.isFile()) { out.push(dir); return out; }
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|mts)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

let changedFiles = 0;
let changedTokens = 0;
const report = [];
for (const root of ROOTS) {
  for (const file of walk(root, [])) {
    const rel = file.split(path.sep).join('/');
    if (allowed(rel)) continue;
    const src = fs.readFileSync(file, 'utf8');
    const centres = /translate-x-(1\/2|\[50%\])/.test(src);
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const edits = [];
    const visit = (node) => {
      const k = node.kind;
      if (k === ts.SyntaxKind.StringLiteral || k === ts.SyntaxKind.NoSubstitutionTemplateLiteral
        || k === ts.SyntaxKind.TemplateHead || k === ts.SyntaxKind.TemplateMiddle || k === ts.SyntaxKind.TemplateTail) {
        // skip import specifiers and object keys
        const parent = node.parent;
        const isModule = parent && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isExternalModuleReference(parent));
        const isKey = parent && ts.isPropertyAssignment(parent) && parent.name === node;
        if (!isModule && !isKey) {
          const start = node.getStart(sf);
          const end = node.getEnd();
          const raw = src.slice(start, end);
          const next = mapText(raw, centres);
          if (next !== raw) edits.push([start, end, raw, next]);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (!edits.length) continue;
    let out = src;
    for (const [s, e, , next] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, s) + next + out.slice(e);
    let n = 0;
    for (const [, , raw, next] of edits) {
      const a = raw.split(/\s+/); const b = next.split(/\s+/);
      a.forEach((t, i) => { if (t !== b[i]) { n++; if (check) report.push(`${rel}: ${t} → ${b[i]}`); } });
    }
    changedFiles++;
    changedTokens += n;
    if (!check) fs.writeFileSync(file, out);
  }
}

if (check) {
  if (report.length) {
    console.log(report.join('\n'));
    console.log(`\n${changedTokens} physical direction class(es) in ${changedFiles} file(s). Use the logical ones (ms/me, ps/pe, inset-s/inset-e, text-start/end, border-s/e, rounded-s/e…), run "node scripts/rtl-logical-classes.mjs", or list a file whose sides are deliberate in scripts/rtl-physical.allow.json.`);
    process.exit(1);
  }
  console.log('rtl: no physical direction classes');
} else {
  console.log(`rtl: ${changedTokens} class(es) in ${changedFiles} file(s) made logical`);
}
