#!/usr/bin/env node
import { start } from './cli-app.js';

process.exitCode = await start(process.argv.slice(2), false);
