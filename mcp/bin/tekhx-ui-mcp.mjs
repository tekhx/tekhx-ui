#!/usr/bin/env node
import { serveStdio } from "../src/server.mjs";

const at = process.argv.indexOf("--registry");
serveStdio({ registry: at > 0 ? process.argv[at + 1] : undefined });
