/**
 * `neuroplex/serve`: just what it takes to serve a brain held in memory over MCP,
 * without the scanner, parsers or CLI. Neuroplex Cloud runs this in a Cloudflare
 * Worker (one Durable Object per brain).
 */
export { BrainHandle, createServer, type ServerOptions } from './mcp/server.js';
export { Brain } from './query/brain.js';
export { BUNDLE_FORMAT, BUNDLE_VERSION, BundleError, brainFromBundle, parseBundle, type BrainBundle } from './cloud/bundle.js';
export { brainFromStream, readBundle, type BundleContents, type ReadBundleOptions } from './cloud/read.js';
export { VERSION } from './version.js';
