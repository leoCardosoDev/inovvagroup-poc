// Run with PLAYWRIGHT_MODULE pointing to an installed Playwright package.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox']});
  const base = process.env.SITE_URL || 'http://127.0.0.1:8080/dist/';
  const reports = [];
  try {
    for (const config of [
      {name:'desktop', width:1440,height:900},
      {name:'mobile',width:390,height:844,touch:true},
      {name:'small-mobile',width:320,height:740,touch:true},
      {name:'tablet',width:1024,height:768,touch:true},
      {name:'reduced-motion',width:390,height:844,touch:true,reduced:true},
      {name:'no-javascript',width:390,height:844,touch:true,noJS:true},
      {name:'animation-failure',width:390,height:844,touch:true,blocked:true},
    ]) {
      const page = await browser.newPage({viewport:{width:config.width,height:config.height},hasTouch:!!config.touch,isMobile:!!config.touch,javaScriptEnabled:!config.noJS,reducedMotion:config.reduced?'reduce':'no-preference'});
      await page.addInitScript(() => {
        window.__vitals = {lcp: 0, cls: 0};
        new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime; }).observe({type: 'largest-contentful-paint', buffered: true});
        new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__vitals.cls += entry.value; }).observe({type: 'layout-shift', buffered: true});
      });
      const errors=[], failed=[], external=[]; let frameRequests=0;
      page.on('pageerror', e=>errors.push(e.message));
      page.on('request', r=>{if(r.url().includes('/sequence/')) frameRequests++;if(!r.url().startsWith('http://127.0.0.1:8080/'))external.push(r.url());});
      page.on('response', r=>{if(r.status()>=400)failed.push(r.url());});
      if(config.blocked) await page.route('**/assets/vendor/**',r=>r.abort());
      await page.goto(base,{waitUntil:'networkidle'});
      await page.evaluate(()=>document.fonts.ready);
      const initialFrames=frameRequests;
      const vitals = await page.evaluate(() => window.__vitals);
      assert(initialFrames <= (config.reduced || config.noJS || config.blocked ? 1 : 9),config.name+' startup buffer must stay bounded: '+initialFrames);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://www.inovvacapitalgroup.com.br/');
      const readGeometry = () => page.evaluate(()=>({height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth,viewport:innerWidth,y:scrollY}));
      const initial = await readGeometry();
      assert(initial.width<=initial.viewport,config.name+' horizontal overflow');
      assert(await page.locator('#hero-title').isVisible());
      if(config.reduced || config.noJS || config.blocked) assert.equal(await page.locator('.pin-spacer').count(),0);
      else assert.equal(await page.locator('.pin-spacer').count(),config.touch?0:1, config.name + ' pin setup; errors: ' + errors.join('; '));
      for(const y of [400,1200,2400,initial.height,1200,0]) {
        await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);
        await page.waitForTimeout(150);
        const geometry=await readGeometry();
        assert.equal(geometry.height,initial.height,config.name+' stable scroll height');
      }
      if(!config.noJS && await page.locator('.site-menu-toggle').isVisible()) {
        await page.locator('.site-menu-toggle').click();
        assert.equal(await page.locator('main').getAttribute('inert'),'');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.site-menu-toggle').evaluate(e=>e===document.activeElement),true);
        await page.locator('.site-menu-toggle').click();
        await page.locator('.site-nav--mobile a[href="#contato"]').click();
        assert.equal(await page.locator('#contato').evaluate(e=>e===document.activeElement),true);
        assert.equal(await page.locator('main').getAttribute('inert'),null);
      }
      await page.locator('#duvidas summary').first().click();
      assert.equal(await page.locator('#duvidas details').first().getAttribute('open'),'');
      assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(external,[]);
      const json=JSON.parse(await page.locator('#structured-data').textContent());
      assert.equal(json['@graph'].find(n=>n['@type']==='FAQPage').mainEntity.length,await page.locator('#duvidas details').count());
      const broken=await page.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash));
      assert.deepEqual(broken,[]);
      if(process.env.AXE_PATH && !config.noJS && !config.blocked) {
        for(const id of ['maicon','grupo','ecossistema','metodo','prova','contato']) { await page.locator('#'+id).scrollIntoViewIfNeeded(); await page.waitForTimeout(200); }
        await page.waitForTimeout(1000);
        await page.addScriptTag({path:process.env.AXE_PATH});
        const results=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','best-practice']}}));
        reports.push({name:config.name,initialFrames,vitals,violations:results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
      } else reports.push({name:config.name,initialFrames});
      if(config.name==='mobile') await page.screenshot({path:'/tmp/inovva-optimized-mobile.png',fullPage:true});
      console.log('PASS',config.name,{initialFrames});
      await page.close();
    }
    console.log(JSON.stringify(reports,null,2));
    fs.writeFileSync('/tmp/inovva-audit-results.json',JSON.stringify(reports,null,2));
    assert(reports.every(r=>!r.violations?.length), 'Accessibility violations found; see audit report');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
