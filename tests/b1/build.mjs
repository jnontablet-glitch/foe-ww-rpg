import { build } from 'vite';
await build({ configFile: false, root: 'tests/b1', worker: { format: 'es' }, build: { outDir: '../../dist/b1', emptyOutDir: true, target: 'es2022' } });
