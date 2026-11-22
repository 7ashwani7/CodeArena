import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Direct mongodb-memory-server to use workspace-local cache directory
const downloadDir = path.resolve(__dirname, '../.cache/mongodb-binaries');
process.env.MONGOMS_DOWNLOAD_DIR = downloadDir;

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 60000,
    hookTimeout: 60000
  }
});
