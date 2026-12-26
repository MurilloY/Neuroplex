import { joinPath } from './extractors/csharp.js';
import type { FileExtraction, RouteMount } from './types.js';

/**
 * C# minimal APIs often register routes in extension methods
 * (`static void MapOrders(this IEndpointRouteBuilder g) { g.MapGet("/orders", ...) }`)
 * called on a route group elsewhere (`app.MapGroup("/api").MapOrders()`). Extractors see
 * one file at a time, so they report the route relative to the method (`mount`) and the
 * call as a `RouteMount`. This pass joins the two across files: `GET /orders` becomes
 * `GET /api/orders`, renaming the route symbol and the calls it owns.
 *
 * Methods are matched by simple name. A method mounted under two different prefixes
 * (or two same-named methods) is ambiguous and keeps its relative paths.
 */
export function applyRouteMounts<T extends { extraction: FileExtraction }>(files: readonly T[]): T[] {
  const byMethod = new Map<string, RouteMount[]>();
  for (const file of files) {
    for (const mount of file.extraction.mounts ?? []) {
      const list = byMethod.get(mount.method) ?? [];
      if (!list.some((m) => m.prefix === mount.prefix && m.from === mount.from)) list.push(mount);
      byMethod.set(mount.method, list);
    }
  }
  if (!byMethod.size) return [...files];

  const resolved = new Map<string, string | undefined>();
  const prefixOf = (method: string, seen: Set<string>): string | undefined => {
    if (resolved.has(method)) return resolved.get(method);
    const mounts = byMethod.get(method);
    if (!mounts || seen.has(method)) return undefined;
    seen.add(method);
    const prefixes = new Set(
      mounts.map((m) => (m.from ? joinPath(prefixOf(m.from, seen) ?? '', m.prefix) : joinPath(m.prefix, ''))),
    );
    const prefix = prefixes.size === 1 ? [...prefixes][0] : undefined;
    resolved.set(method, prefix);
    return prefix;
  };

  return files.map((file) => {
    const { extraction } = file;
    if (!extraction.symbols.some((s) => s.http?.mount)) return file;
    const names = new Set(extraction.symbols.map((s) => s.name));
    const renamed = new Map<string, string>();
    const symbols = extraction.symbols.map((s) => {
      const prefix = s.http?.mount ? prefixOf(s.http.mount, new Set()) : undefined;
      if (!s.http || prefix === undefined || prefix === '/') return s;
      const path = joinPath(prefix, s.http.path);
      const http = { method: s.http.method, path };
      if (s.name !== `${s.http.method} ${s.http.path}` && !s.name.startsWith(`${s.http.method} ${s.http.path} (`)) {
        return { ...s, http };
      }
      let name = `${s.http.method} ${path}`;
      for (let n = 2; names.has(name); n++) name = `${s.http.method} ${path} (${n})`;
      names.delete(s.name);
      names.add(name);
      renamed.set(s.name, name);
      return { ...s, name, http };
    });
    const rename = (caller: string): string => renamed.get(caller) ?? caller;
    return {
      ...file,
      extraction: {
        ...extraction,
        symbols,
        calls: extraction.calls.map((c) => (renamed.has(c.caller) ? { ...c, caller: rename(c.caller) } : c)),
        requests: extraction.requests.map((r) => (renamed.has(r.caller) ? { ...r, caller: rename(r.caller) } : r)),
      },
    };
  });
}
