/**
 * The package version. A constant rather than a read of package.json, so the engine
 * also runs where there is no file system (neuroplex/serve in a Worker).
 * test/version.test.ts fails if it drifts from package.json: bump both on release.
 */
export const VERSION = '0.11.0';
