import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Everything inlines into dist/index.html: it runs from any static host, or by double-clicking it.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
