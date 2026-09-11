const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
for(const baseline of (process.env.HERO_BASELINE ? [true,false] : [false])){
 const page=await browser.newPage({viewport:{width:1440,height:900}});let blocked=false;
 await page.addInitScript(()=>{window.drawn=[];const draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(this.canvas.id==='scroll-sequence-canvas')window.drawn.push(Number(image.src.match(/frame-(\d+)/)?.[1]));return draw.call(this,image,...args);};});
 if(baseline)await page.route('**/hero-sequence.js*',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(process.env.HERO_BASELINE,'utf8')}));
 await page.route('**/sequence/*.webp',r=>blocked?r.abort():r.continue());
 await page.goto(process.env.SITE_URL || 'http://127.0.0.1:8080/dist/',{waitUntil:'networkidle'});
 await page.evaluate(()=>window.scrollTo({top:200,behavior:'instant'}));
 await page.waitForFunction(()=>window.drawn.some(n=>n>20));await page.waitForTimeout(800);
 blocked=true;await page.evaluate(()=>{window.drawn=[];window.scrollTo({top:800,behavior:'instant'});});
 await page.waitForTimeout(1100);
 const drawn=await page.evaluate(()=>window.drawn);
 const jumped=drawn.includes(1);
 console.log(baseline?'BEFORE':'AFTER',{jumpedToFirstFrame:jumped,paints:drawn.length});
 assert.equal(jumped,baseline,'Only the original implementation should jump back to the first frame');
 await page.close();
}
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
