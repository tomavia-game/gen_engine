// Close-ups in the real player: Mabel's shop, the kelp, the Ramen Stall sign, Taro, Wren, Saffron.
const { chromium } = require("playwright"); const fs=require("fs");
const out="/home/user/gen_engine/.claude/worktrees/live/study-runs/f/ramen-run/closeups"; fs.mkdirSync(out,{recursive:true});
(async()=>{ const br=await chromium.launch({args:["--use-gl=swiftshader","--enable-unsafe-swiftshader"]}); const p=await br.newPage({viewport:{width:1280,height:720}});
 await p.goto("http://127.0.0.1:5401/player.html?bundle=ramen-run"); await p.waitForTimeout(8000);
 for(let i=0;i<8;i++){await p.keyboard.press("Enter");await p.waitForTimeout(900);}
 const go=async(n,inj,press,wait=2500)=>{await p.evaluate((i)=>{const el=document.querySelector("[data-gen-player]").__genPlayer;el.sim.inject(i);},inj);await p.waitForTimeout(wait);for(const k of press){await p.keyboard.press(k);await p.waitForTimeout(1800);}await p.screenshot({path:`${out}/${n}.png`});console.log(n,await p.evaluate(()=>document.body.innerText.replace(/\s+/g," ").slice(0,500)));for(let i=0;i<4;i++){await p.keyboard.press("Enter");await p.waitForTimeout(500);} await p.keyboard.press("Escape");await p.waitForTimeout(600);const paused=await p.evaluate(()=>/Paused/.test(document.body.innerText));if(paused){await p.keyboard.press("Escape");await p.waitForTimeout(600);}};
 await go("kelp",{area:"gull_pier",pos:{x:48,y:24.5},quests:{main_lantern_broth:3}},[],4000);
 await go("wren",{area:"gull_pier",pos:{x:27.5,y:54.8}},["KeyE"]);
 await go("juno",{area:"clover_farm",pos:{x:20.5,y:55.8}},["KeyE"]);
 await go("sign",{area:"kettle_harbour",pos:{x:21.5,y:40.6}},["KeyE"]);
 await go("shop",{area:"kettle_harbour",pos:{x:47.5,y:40.8}},["KeyE","Enter","Enter"]);
 await br.close(); })().catch(e=>{console.error(e);process.exit(1)});
