import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)(process.cwd()+"/node_modules/.pnpm/sharp@0.35.6_@types+node@22.20.7/node_modules/sharp");
const [out,cols,...f]=process.argv.slice(2);const c=+cols,w=320,h=320;
const comps=await Promise.all(f.map(async(x,i)=>({input:await sharp(x).resize(w,h,{fit:"contain",background:"#888"}).png().toBuffer(),left:(i%c)*w,top:Math.floor(i/c)*h})));
await sharp({create:{width:c*w,height:Math.ceil(f.length/c)*h,channels:3,background:"#000"}}).composite(comps).png().toFile(out);
