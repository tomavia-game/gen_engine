import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)(process.cwd()+"/node_modules/.pnpm/sharp@0.35.6_@types+node@22.20.7/node_modules/sharp");
for (let i=2;i<process.argv.length;i+=2) await sharp(process.argv[i]).resize({width:960,withoutEnlargement:true}).webp({quality:70}).toFile("docs/study/2026-12-23/img/pharaoh-tiles-"+process.argv[i+1]+".webp");
