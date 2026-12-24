import fs from 'node:fs';
import path from 'node:path';

const CLIENT_SRC = path.resolve(process.cwd(), 'client', 'src');
const BANNED_PATTERNS = [
  /github\.com/i,
  /\blive demo\b/i,
  /\bproject links\b/i,
  /\bdeveloper links\b/i,
  /\bsource code\b/i,
  /github\.io/i,
];

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'tests') continue;
      results.push(...walk(full));
    } else if (/\.(tsx?|jsx?|html|css)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const files = walk(CLIENT_SRC);
const violations = [];

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(content)) {
      violations.push({ file: path.relative(process.cwd(), file), pattern: pattern.toString() });
    }
  }
}

if (violations.length > 0) {
  console.error('[AUDIT FAILED] Public link ban violations found:');
  for (const v of violations) console.error(`  - ${v.file} matched ${v.pattern}`);
  process.exit(1);
}

console.log(`[AUDIT PASSED] Scanned ${files.length} public client files. Zero banned GitHub/Live Demo/Source Code/Repository links found.`);
