import type { Graph } from '../graph/graph.js';
import { EDGES_FILE, GRAPH_DIR, GraphReader, NODES_FILE } from '../graph/jsonl.js';
import { CONFIG_FILE } from '../config/config.js';
import { Brain } from '../query/brain.js';
import { BUNDLE_FORMAT, BundleError, checkBundlePath, checkBundleVersion } from './bundle.js';

export interface BundleContents {
  graph: Graph;
  /** Text of `neuroplex.json`. */
  config: string;
  /** Notes and stored code as UTF-8 (half the memory of a string with any non-Latin character); empty with `keepFiles: false`. */
  files: Map<string, Uint8Array>;
  /** Whether the bundle carries the project's code. */
  hasSource: boolean;
}

export interface ReadBundleOptions {
  /** Keep notes and code (default). Turn off to only check a bundle. */
  keepFiles?: boolean;
}

/**
 * Reads a bundle (decompressed UTF-8) while it arrives. The graph is built line by line, so
 * the JSON text is never in memory: a Cloudflare Worker has 128 MB for everything, and the
 * text of a large brain alone can take that. Errors of `chunks` itself pass through.
 */
export async function readBundle(chunks: AsyncIterable<Uint8Array>, options: ReadBundleOptions = {}): Promise<BundleContents> {
  const parser = new BundleParser(options.keepFiles ?? true);
  const decoder = new TextDecoder();
  for await (const chunk of chunks) parser.write(decoder.decode(chunk, { stream: true }));
  parser.write(decoder.decode());
  return parser.finish();
}

/** Loads a brain from a bundle's bytes, entirely in memory. See `readBundle`. */
export async function brainFromStream(chunks: AsyncIterable<Uint8Array>, label = 'bundle'): Promise<Brain> {
  const { config, graph, files } = await readBundle(chunks);
  return Brain.fromGraph(config, graph, files, label);
}

/** Where the text of one file in the bundle goes, piece by piece. */
interface Sink {
  write(text: string): void;
  end(): void;
}

const NOTHING: Sink = { write() {}, end() {} };

/**
 * A JSON parser for the one shape a bundle has. It is written as a generator that yields when it
 * needs more text, so it reads top to bottom although the text comes in chunks.
 */
class BundleParser {
  private text = '';
  private pos = 0;
  private ended = false;
  private done = false;
  private readonly run = this.bundle();

  private readonly reader = new GraphReader();
  private readonly files = new Map<string, Uint8Array>();
  private readonly seen = new Set<string>();
  private config: string | undefined;
  private hasSource = false;

  constructor(private readonly keepFiles: boolean) {}

  write(text: string): void {
    if (!text) return;
    this.text = this.text.slice(this.pos) + text;
    this.pos = 0;
    this.step();
  }

  finish(): BundleContents {
    this.ended = true;
    this.step();
    return { graph: this.reader.finish(), config: this.config!, files: this.files, hasSource: this.hasSource };
  }

  private step(): void {
    if (!this.done) this.done = this.run.next().done === true;
  }

  // ── Bundle ────────────────────────────────────────────────────────────

  private *bundle(): Generator<void, void> {
    const top = new Map<string, unknown>();
    if ((yield* this.peek()) !== '{') throw new BundleError('Not a brain bundle.');
    let hasFiles = false;
    for (const more = this.members(); ; ) {
      const key = yield* more();
      if (key === undefined) break;
      if (key === 'files' && (yield* this.peek()) === '{') {
        if (hasFiles) throw new BundleError('The bundle has its files twice.');
        hasFiles = true;
        yield* this.filesObject();
      } else {
        const value = yield* this.value();
        if (key === 'format' && value !== BUNDLE_FORMAT) throw new BundleError('Not a brain bundle.');
        if (key === 'version') checkBundleVersion(value);
        top.set(key, value);
      }
    }
    if (top.get('format') !== BUNDLE_FORMAT) throw new BundleError('Not a brain bundle.');
    checkBundleVersion(top.get('version'));
    if (!hasFiles) throw new BundleError('The bundle has no files.');
    if (this.config === undefined) throw new BundleError('The bundle has no neuroplex.json.');
    if ((yield* this.peek()) !== '') throw this.invalid();
  }

  private *filesObject(): Generator<void, void> {
    for (const more = this.members(); ; ) {
      const path = yield* more();
      if (path === undefined) return;
      checkBundlePath(path);
      if (this.seen.has(path)) throw new BundleError(`${path} is in the bundle twice.`);
      this.seen.add(path);
      if ((yield* this.peek()) !== '"') throw new BundleError(`${path} is not text.`);
      const sink = this.sinkFor(path);
      yield* this.string(sink);
      sink.end();
    }
  }

  private sinkFor(path: string): Sink {
    if (path === `${GRAPH_DIR}/${NODES_FILE}`) return this.reader.nodes(path);
    if (path === `${GRAPH_DIR}/${EDGES_FILE}`) return this.reader.edges(path);
    if (path === CONFIG_FILE) return collect((text) => (this.config = text));
    if (path.startsWith('source/')) this.hasSource = true;
    return this.keepFiles ? collect((text) => this.files.set(path, new TextEncoder().encode(text))) : NOTHING;
  }

  // ── JSON ──────────────────────────────────────────────────────────────

  private invalid(): BundleError {
    return new BundleError(this.ended ? 'Not a brain bundle: it ends too early.' : 'Not a brain bundle: invalid JSON.');
  }

  /** The next character that is not white space, not consumed; `''` at the end of the text. */
  private *peek(): Generator<void, string> {
    for (;;) {
      while (this.pos < this.text.length) {
        const c = this.text[this.pos]!;
        if (c !== ' ' && c !== '\n' && c !== '\r' && c !== '\t') return c;
        this.pos++;
      }
      if (this.ended) return '';
      yield;
    }
  }

  private *expect(char: string): Generator<void, void> {
    if ((yield* this.peek()) !== char) throw this.invalid();
    this.pos++;
  }

  /** Walks an object: each call returns the next key, with the value next in the text, or `undefined` past the last one. */
  private members(): () => Generator<void, string | undefined> {
    let first = true;
    const parser = this;
    return function* () {
      if (first) yield* parser.expect('{');
      const c = yield* parser.peek();
      if (c === '}') {
        parser.pos++;
        return undefined;
      }
      if (!first) {
        yield* parser.expect(',');
        yield* parser.peek();
      }
      first = false;
      let key = '';
      yield* parser.string({ write: (text) => void (key += text), end() {} });
      yield* parser.expect(':');
      return key;
    };
  }

  /** A top-level value we may need (a string, number, boolean or null). Nothing in a bundle nests elsewhere. */
  private *value(): Generator<void, unknown> {
    const c = yield* this.peek();
    if (c === '"') {
      let out = '';
      yield* this.string({ write: (text) => void (out += text), end() {} });
      return out;
    }
    let raw = '';
    for (let next = c; /[-+.\w]/.test(next); next = yield* this.peek()) {
      raw += next;
      this.pos++;
    }
    try {
      return JSON.parse(raw);
    } catch {
      throw this.invalid();
    }
  }

  private *string(sink: Sink): Generator<void, void> {
    yield* this.expect('"');
    for (;;) {
      // Up to the closing quote, or to the last escape that is complete.
      let end = this.pos;
      let closed = false;
      while (end < this.text.length) {
        const c = this.text.charCodeAt(end);
        if (c === 34) {
          closed = true;
          break;
        }
        if (c === 92) {
          const length = this.text[end + 1] === 'u' ? 6 : 2;
          if (end + length > this.text.length) break;
          end += length;
        } else {
          end++;
        }
      }
      if (end > this.pos) {
        let piece: string;
        try {
          piece = JSON.parse(`"${this.text.slice(this.pos, end)}"`) as string;
        } catch {
          throw this.invalid();
        }
        this.pos = end;
        sink.write(piece);
      }
      if (closed) {
        this.pos++;
        return;
      }
      if (this.ended) throw this.invalid();
      yield;
    }
  }
}

function collect(done: (text: string) => void): Sink {
  const pieces: string[] = [];
  return { write: (text) => void pieces.push(text), end: () => done(pieces.join('')) };
}
