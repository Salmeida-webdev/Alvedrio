import {build} from "esbuild";
await build({entryPoints:["cloudflare/index.mjs"],outfile:".cloudflare/worker.mjs",bundle:true,format:"esm",platform:"neutral",target:"es2022",external:["cloudflare:workers"],loader:{".sql":"text"},sourcemap:false});
