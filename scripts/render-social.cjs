// Render the existing brand on an opaque background for link previews.
// Requires Playwright only when regenerating this static asset.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const root = path.resolve(__dirname, '..');
  const logo = fs.readFileSync(path.join(root, 'assets/design-system/assets/inovva-logo-light.png')).toString('base64');
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
    await page.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Inovva Group</title><style>html,body{margin:0;width:1200px;height:630px;background:#02041d}body{display:grid;place-items:center}img{display:block;width:800px;height:auto}</style></head><body><img src="data:image/png;base64,${logo}" width="869" height="263" alt="Inovva Group"></body></html>`);
    await page.locator('img').evaluate(image => image.decode());
    await page.screenshot({path:path.join(root,'assets/images/inovva-group-share-v2.jpg'),type:'jpeg',quality:95});
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
