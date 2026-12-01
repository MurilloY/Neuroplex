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
export { VERSION } from './version.js';
