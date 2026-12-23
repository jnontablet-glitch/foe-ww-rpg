import { build } from 'vite'
await build({ configFile:false, root:'apps/dispatch', base:'./', worker:{format:'es'},
  build:{outDir:'../../dist/dispatch',emptyOutDir:true,target:'es2022'} })
