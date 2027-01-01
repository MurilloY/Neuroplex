import type { AffectedRef, ChangedRef, DiffRef, DiffReport } from './diff.js';

/** Marks the comment, so the GitHub Action finds and updates its own. */
export const COMMENT_MARK = '<!-- neuroplex-impact -->';

const MAX_ITEMS = 15;
const MAX_NAMES = 6;

export interface MarkdownOptions {
  /** Where paths link to: `https://github.com/owner/repo/blob/<commit>`. */
  linkBase?: string;
}

/** Nothing outside the change depends on it. */
export const isQuiet = (report: DiffReport): boolean =>
  !report.affected.length && !report.removed.some((r) => r.stillUsedBy.length);

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

function split(report: DiffReport) {
  const tests = report.affected.filter((a) => a.test);
  const routes = report.affected.filter((a) => !a.test && a.kind === 'route');
  const others = report.affected.filter((a) => !a.test && a.kind !== 'route');
  return { tests, routes, others };
}

/** Routes include the commands of a CLI, which have no HTTP path. */
const routeNoun = (routes: AffectedRef[]): [string, string] =>
  routes.some((r) => r.http) || !routes.length
    ? routes.every((r) => r.http) ? ['endpoint', 'endpoints'] : ['endpoint or command', 'endpoints and commands']
    : ['command', 'commands'];

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function headline(report: DiffReport, strong: (s: string) => string): string {
  const { tests, routes } = split(report);
  const parts = [...(routes.length ? [plural(routes.length, ...routeNoun(routes))] : []), ...(tests.length ? [plural(tests.length, 'test')] : [])];
  const what = [
    ...(report.changed.length ? [`${report.changed.length} changed`] : []),
    ...(report.removed.length ? [`${report.removed.length} removed`] : []),
    ...(report.added ? [`${report.added} new`] : []),
  ];
  if (!what.length) return 'No function, class or route changed.';
  const reach = report.affected.length
    ? `The change reaches ${strong(`${plural(report.affected.length, 'place')} in ${plural(report.files, 'file')}`)}${parts.length ? `, including ${parts.join(' and ')}` : ''}.`
    : 'Nothing outside the change was found to depend on it.';
  return `${reach} Functions, classes and routes: ${what.join(', ')}.`;
}

/** Affected code grouped by file, in the order given. */
function byFile<T extends DiffRef>(refs: T[]): [string, T[]][] {
  const files = new Map<string, T[]>();
  for (const r of refs) files.set(r.path, [...(files.get(r.path) ?? []), r]);
  return [...files];
}

export function diffText(report: DiffReport): string {
  const { tests, routes, others } = split(report);
  const where = (r: DiffRef) => `${r.http ? `${r.http}  ` : ''}${r.name} (${r.path}:${r.line})`;
  const out = [headline(report, (s) => s)];
  const list = (title: string, lines: string[]) => {
    if (!lines.length) return;
    out.push('', `${title}:`, ...lines.slice(0, MAX_ITEMS * 2).map((l) => `  ${l}`));
    if (lines.length > MAX_ITEMS * 2) out.push(`  … and ${lines.length - MAX_ITEMS * 2} more`);
  };
  list('Removed, but still used', report.removed.flatMap((r) => r.stillUsedBy.map((u) => `${r.name}, by ${where(u)}`)));
  list('Changed', report.changed.map((c) => `${where(c)}  reaches ${c.reaches}`));
  list(capital(routeNoun(routes)[1]), routes.map(where));
  list('Other code', others.map(where));
  list('Tests', tests.map(where));
  return out.join('\n');
}

export function diffMarkdown(report: DiffReport, options: MarkdownOptions = {}): string {
  const { tests, routes, others } = split(report);
  const place = (path: string, line?: number, text = line ? `${path}:${line}` : path) => {
    if (!options.linkBase) return code(text);
    const url = path.split('/').map(encodeSegment).join('/');
    return `[${code(text)}](${options.linkBase}/${url}${line ? `#L${line}` : ''})`;
  };
  const named = (r: DiffRef) => place(r.path, r.line, r.name);
  const names = (refs: DiffRef[]) =>
    refs.slice(0, MAX_NAMES).map(named).join(', ') + (refs.length > MAX_NAMES ? ` and ${refs.length - MAX_NAMES} more` : '');
  const items = (lines: string[], noun: string) => [
    ...lines.slice(0, MAX_ITEMS).map((l) => `- ${l}`),
    ...(lines.length > MAX_ITEMS ? [`- and ${plural(lines.length - MAX_ITEMS, `more ${noun}`)}`] : []),
  ];
  const files = (refs: AffectedRef[]) => items(byFile(refs).map(([path, list]) => `${code(path)}: ${names(list)}`), 'file');
  const folded = (title: string, lines: string[]) => ['', `<details><summary>${title}</summary>`, '', ...lines, '', '</details>'];

  const out = [COMMENT_MARK, '### What this change can affect', '', headline(report, (s) => `**${s}**`)];
  const broken = report.removed.filter((r) => r.stillUsedBy.length);
  if (broken.length) {
    out.push('', '**Removed, but still used**', '', ...items(broken.map((r) => `${code(r.name)} (was in ${code(r.path)}), used by ${names(r.stillUsedBy)}`), 'item'));
  }
  if (routes.length) {
    out.push('', `**${capital(routeNoun(routes)[1])}**`, '', ...items(routes.map((r) => (r.http ? `${code(r.http)}: ${named(r)}` : `${named(r)} in ${code(r.path)}`)), 'item'));
  }
  if (others.length) out.push('', '**Other code**', '', ...files(others));
  if (tests.length) out.push(...folded(`Tests that go through it (${tests.length})`, files(tests)));
  const reaching = report.changed.filter((c: ChangedRef) => c.reaches);
  if (reaching.length) {
    out.push(...folded(`Where it comes from (${reaching.length})`, items(reaching.map((c) => `${named(c)} in ${code(c.path)}: reaches ${c.reaches}`), 'item')));
  }
  out.push('', '<sub>Found by [Neuroplex](https://neuroplex.dev) reading the code, without AI. Dynamic calls and changes outside functions and classes are not traced.</sub>');
  return out.join('\n');
}

/** A code span. The text comes from the code under review, so it must not be able to close it. */
const code = (text: string): string => `\`${text.replace(/[`\r\n]+/g, ' ').trim() || ' '}\``;

const encodeSegment = (s: string): string => encodeURIComponent(s).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
