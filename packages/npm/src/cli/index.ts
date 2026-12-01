#!/usr/bin/env node
import { VERSION } from '../version.js';

// Placeholder CLI until M1 adds `scan`, `build` and `status`.
const args = process.argv.slice(2);

if (args[0] === '--version' || args[0] === '-v') {
  console.log(VERSION);
} else {
  console.log(`Neuroplex v${VERSION}`);
  console.log('A plug-and-play brain for your AI. Work in progress, no commands available yet.');
  console.log('Follow along: https://github.com/MurilloY/Neuroplex');
}
