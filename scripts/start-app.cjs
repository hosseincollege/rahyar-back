const { existsSync } = require('node:fs');
const { join, resolve } = require('node:path');

const mode = process.argv[2] === 'server' ? 'server' : 'local';
const operationsRoot = resolve(__dirname, '..', '..', 'rahyar-ops', 'backend');
const dependenciesRoot = resolve(__dirname, '..', 'node_modules');
const outputDirectory = process.env.RAHYAR_BUILD_DIR || join(operationsRoot, 'build', mode === 'server' ? 'active' : 'local');
const entry = join(outputDirectory, 'main.js');

process.env.NODE_PATH = [dependenciesRoot, process.env.NODE_PATH].filter(Boolean).join(require('node:path').delimiter);
require('node:module').Module._initPaths();

if (!existsSync(entry)) {
  throw new Error(`Rahyar ${mode} build was not found at ${entry}. Build the backend into the operations folder first.`);
}

process.env.RAHYAR_UPLOAD_DIR ||= join(operationsRoot, 'uploads');
process.env.RAHYAR_BACKUP_DIR ||= join(operationsRoot, 'data-backups');
if (mode === 'server') process.env.PORT ||= '3116';

require(entry);
