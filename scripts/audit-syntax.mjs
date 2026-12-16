import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
let ts;
try {
  const typescriptModule = await import('typescript');
  ts = typescriptModule.default ?? typescriptModule;
} catch {
  process.stderr.write('TypeScript is not installed in this project. Run npm ci before npm run audit:syntax.\n');
  process.exit(2);
}

const roots = ['src', 'supabase/functions', 'scripts'];
const files = [];

function walk(path) {
  const stat = statSync(path);
  if (stat.isFile()) {
    if (/\.(tsx?|jsx?|mjs)$/.test(path) && !path.endsWith('.d.ts')) files.push(path);
    return;
  }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    walk(join(path, entry.name));
  }
}

for (const root of roots) walk(resolve(root));
let errors = 0;
let crashes = 0;

for (const file of files) {
  try {
    const result = ts.transpileModule(readFileSync(file, 'utf8'), {
      fileName: file,
      reportDiagnostics: true,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    for (const diagnostic of result.diagnostics || []) {
      if (diagnostic.category !== ts.DiagnosticCategory.Error) continue;
      errors += 1;
      const location = diagnostic.file && diagnostic.start !== undefined
        ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
        : null;
      const where = location ? `${location.line + 1}:${location.character + 1}` : '';
      process.stderr.write(`FAIL ${file}${where ? `:${where}` : ''} ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}\n`);
    }
  } catch (error) {
    crashes += 1;
    process.stderr.write(`FAIL ${file} compiler error: ${error instanceof Error ? error.message : String(error)}\n`);
  }
}

process.stdout.write(`${files.length} source files checked; ${errors} syntax diagnostics; ${crashes} compiler errors.\n`);
if (errors || crashes) process.exitCode = 1;
