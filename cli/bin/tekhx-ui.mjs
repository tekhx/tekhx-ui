#!/usr/bin/env node
import { run } from "../src/main.mjs";

/* `npx tekhx-ui list | head` closes the pipe early: that is not an error. */
for (const stream of [process.stdout, process.stderr]) stream.on("error", (err) => { if (err.code === "EPIPE") process.exit(0); throw err; });

run(process.argv.slice(2)).then((code) => { process.exitCode = code; });
