import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, type SyntaxNode } from '../parser.js';
import { emptyExtraction, type ExtractedCall, type ExtractedSymbol, type FileExtraction } from '../types.js';

/** Collects what an extractor reports, keeping symbol names unique and calls distinct. */
export class ExtractionSink {
  readonly out: FileExtraction = emptyExtraction();
  readonly #symbols = new Map<string, ExtractedSymbol>();
  readonly #calls = new Set<string>();

  has(name: string): boolean {
    return this.#symbols.has(name);
  }

  /** Adds a symbol unless the name is taken; a definition takes the place of an earlier declaration. */
  symbol(name: string, kind: SymbolKind, node: SyntaxNode, exported: boolean, extra: Partial<ExtractedSymbol> = {}): void {
    const known = this.#symbols.get(name);
    if (known) {
      if (known.declaration && !extra.declaration) {
        known.range = lineRange(node);
        delete known.declaration;
      }
      return;
    }
    const symbol: ExtractedSymbol = { name, kind, range: lineRange(node), exported, ...extra };
    this.#symbols.set(name, symbol);
    this.out.symbols.push(symbol);
  }

  /** `name`, or `name (2)`, `name (3)`... when already taken in this file. */
  uniqueName(name: string): string {
    if (!this.has(name)) return name;
    let n = 2;
    while (this.has(`${name} (${n})`)) n++;
    return `${name} (${n})`;
  }

  /** Adds a call once per caller, receiver and callee. */
  call(call: ExtractedCall): void {
    const key = `${call.caller}\0${call.callee}\0${call.object ?? ''}\0${call.objectType ?? ''}`;
    if (this.#calls.has(key)) return;
    this.#calls.add(key);
    this.out.calls.push(call);
  }

  field(type: string, name: string, declared: string): void {
    const fields = ((this.out.fields ??= {})[type] ??= {});
    fields[name] ??= declared;
  }
}

export const lineOf = (node: SyntaxNode): number => node.startPosition.row + 1;

/** The doc of a constant: `= value`, shortened. */
export const valueDoc = (value: string): string => `= ${value.length > 120 ? `${value.slice(0, 117)}...` : value}`;
