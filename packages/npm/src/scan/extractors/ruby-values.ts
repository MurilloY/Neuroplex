import { namedChildren, type SyntaxNode } from '../parser.js';

/** Arguments of a call, keyword options excluded. */
export function args(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments');
  return list ? namedChildren(list).filter((c) => c.type !== 'pair' && c.type !== 'block_argument' && c.type !== 'comment') : [];
}

/** `key: value` and `"key" => value` pairs of a call. */
export function pairs(call: SyntaxNode): { key: string; symbol: boolean; value: SyntaxNode }[] {
  const list = call.childForFieldName('arguments');
  return (list ? namedChildren(list) : []).flatMap((pair) => {
    if (pair.type !== 'pair') return [];
    const key = pair.childForFieldName('key');
    const value = pair.childForFieldName('value');
    if (!key || !value) return [];
    const text = symbolOrString(key);
    return text === undefined ? [] : [{ key: text, symbol: key.type !== 'string', value }];
  });
}

export function option(call: SyntaxNode, key: string): SyntaxNode | undefined {
  return pairs(call).find((p) => p.symbol && p.key === key)?.value;
}

/** String content with interpolations as `{}`. */
export function stringValue(node: SyntaxNode | undefined): string | undefined {
  if (node?.type !== 'string') return undefined;
  return namedChildren(node)
    .map((c) => (c.type === 'interpolation' ? '{}' : c.text))
    .join('');
}

export function symbolOrString(node: SyntaxNode | undefined): string | undefined {
  if (node?.type === 'simple_symbol') return node.text.slice(1);
  if (node?.type === 'hash_key_symbol') return node.text;
  return stringValue(node);
}

/** Symbols or strings of `:a`, `[:a, :b]` or `%i[a b]`. */
export function nameList(node: SyntaxNode | undefined): string[] {
  if (!node) return [];
  if (node.type === 'array') return namedChildren(node).flatMap(nameList);
  if (node.type === 'symbol_array' || node.type === 'string_array') return namedChildren(node).map((c) => c.text);
  const one = symbolOrString(node);
  return one === undefined ? [] : [one];
}

/** URL of a request: a string, a concatenation starting with one, or `URI("...")` / `URI.parse("...")`. */
export function requestUrl(node: SyntaxNode | undefined): string | undefined {
  if (node?.type === 'call' && /^(URI|parse)$/.test(node.childForFieldName('method')?.text ?? '')) return requestUrl(args(node)[0]);
  if (node?.type === 'binary' && node.childForFieldName('operator')?.type === '+') {
    const head = requestUrl(node.childForFieldName('left') ?? undefined);
    return head === undefined ? undefined : head + (stringValue(node.childForFieldName('right') ?? undefined) ?? '{}');
  }
  return stringValue(node);
}
