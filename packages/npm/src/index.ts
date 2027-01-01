/**
 * Neuroplex public API.
 * See https://github.com/MurilloY/Neuroplex/blob/main/docs/ARCHITECTURE.md
 */

export * from './graph/schema.js';
export * from './graph/ids.js';
export { Graph, GraphError, edgeKey } from './graph/graph.js';
export {
  readGraph,
  writeGraph,
  serializeNodes,
  serializeEdges,
  parseNodes,
  parseEdges,
  JsonlError,
  GRAPH_DIR,
  NODES_FILE,
  EDGES_FILE,
} from './graph/jsonl.js';
export {
  NeuroplexConfigSchema,
  parseConfig,
  createConfig,
  loadConfig,
  writeConfig,
  configJsonSchema,
  ConfigError,
  CONFIG_FILE,
  CONFIG_VERSION,
  CONFIG_SCHEMA_URL,
  type NeuroplexConfig,
  type NeuroplexConfigInput,
} from './config/config.js';
export { scanProject, type ScanOptions, type ScanResult } from './scan/scan.js';
export { extractSource } from './scan/extract.js';
export type * from './scan/types.js';
export { buildBrain, type BuildOptions, type BuildResult } from './brain/build.js';
export { brainStatus, type BrainStatus } from './brain/status.js';
export { graphStats, type GraphStats } from './brain/stats.js';
export {
  brainTasks,
  listTasks,
  writeResult,
  parseResult,
  PHASES,
  RESULT_FORMAT,
  EnrichmentError,
  type EnrichmentTask,
  type EnrichmentResult,
  type Phase,
  type TaskList,
  type WriteReport,
} from './enrich/index.js';
export { Brain, STORED_SOURCE_DIR } from './query/brain.js';
export { SearchIndex, type SearchHit, type SearchOptions } from './query/search.js';
export * as queries from './query/queries.js';
export { createServer, BrainHandle, SERVER_INSTRUCTIONS, type ServerOptions } from './mcp/server.js';
export { brainFromStream, readBundle, type BundleContents, type ReadBundleOptions } from './cloud/read.js';
export { parseBundle, brainFromBundle, BundleError, BUNDLE_FORMAT, BUNDLE_VERSION, type BrainBundle } from './cloud/bundle.js';
export { packBrain, type PackOptions, type PackResult } from './cloud/pack.js';
export { serveStdio } from './mcp/serve.js';
export { diffImpact, type DiffOptions, type DiffReport } from './diff/diff.js';
export { diffMarkdown, diffText } from './diff/report.js';
export { VERSION } from './version.js';
