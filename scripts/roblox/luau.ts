/**
 * Serialises plain JS data (numbers, strings, booleans, arrays, objects) as a Luau table literal.
 * Used by the Roblox generators so that the Luau catalogue is always derived from the TypeScript source
 * of truth in src/shared (never edited by hand).
 */
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = new Set([
  'and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'if', 'in', 'local', 'nil', 'not', 'or',
  'repeat', 'return', 'then', 'true', 'until', 'while', 'continue', 'type', 'export',
]);

function str(s: string): string {
  // JSON escapes are valid Luau escapes for everything JSON emits (\" \\ \n \r \t \b \f \uXXXX is not: convert it)
  return JSON.stringify(s).replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => `\\u{${h}}`);
}

function key(k: string): string {
  return IDENT.test(k) && !RESERVED.has(k) ? k : `[${str(k)}]`;
}

export function toLuau(v: unknown, indent = ''): string {
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('non-finite number in catalogue');
    return Number.isInteger(v) ? String(v) : String(+v.toPrecision(12));
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'string') return str(v);
  const next = indent + '\t';
  if (Array.isArray(v)) {
    if (v.length === 0) return '{}';
    const flat = v.every((x) => typeof x !== 'object' || x === null);
    if (flat) return `{ ${v.map((x) => toLuau(x, next)).join(', ')} }`;
    return `{\n${v.map((x) => next + toLuau(x, next)).join(',\n')},\n${indent}}`;
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
    if (entries.length === 0) return '{}';
    return `{\n${entries.map(([k, x]) => `${next}${key(k)} = ${toLuau(x, next)}`).join(',\n')},\n${indent}}`;
  }
  throw new Error('unsupported value: ' + typeof v);
}

export function luauModule(header: string, value: unknown): string {
  return `-- ${header}\n-- GERADO AUTOMATICAMENTE por scripts/roblox/gen-catalog.ts a partir de src/shared (TypeScript).\n-- Não edite à mão: rode \`npm run roblox:catalog\` depois de mudar o jogo original.\n\nreturn ${toLuau(value)}\n`;
}
