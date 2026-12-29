import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const phase = process.argv[2] || 'after';
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
const baseURL = 'http://127.0.0.1:4173';
try {
  await Promise.all(['en','ar'].map(async language => {
    const id = language === 'ar' ? 'UP-48218' : 'UP-48219';
    const context = await browser.newContext({baseURL});
    const page = await context.newPage();
    page.setDefaultTimeout(120000);
    await context.addCookies([{name:'upping_admin_locale', value:language, url:baseURL}]);
    const login = await context.request.post('/api/admin/v1/auth/login', {data:{email:'owner@upping.test',password:'Upping123!'}});
    assert.equal(login.status(),200);
    const screens = {
      login:'/login',home:'/',products:'/products',form:'/products/1',orders:'/orders',
      detail:'/orders/'+id,import:'/products/import',invoice:'/orders/print?kind=invoice&ids='+id,
      packing:'/orders/print?kind=packing&ids='+id
    };
    for (const [name,path] of Object.entries(screens)) {
      const print = ['invoice','packing'].includes(name);
      if (process.argv[3] && !process.argv.slice(3).includes(name)) continue;
      await page.emulateMedia({media:print?'print':'screen'});
      await page.goto(path);

      await page.locator(print?'article[lang]': 'main h1').first().waitFor();
      await page.waitForLoadState('networkidle');
      for (const width of [390,1280]) {
        await page.setViewportSize({width,height:960});
        await page.evaluate(async()=> {
          await document.fonts.ready;
          await Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode().catch(()=>{});}));
        });
        await page.screenshot({path:'evidence/brand/'+phase+'/'+name+'-'+language+'-'+width+'.png',fullPage:true,animations:'disabled'});
      }
      console.log(language,name);
    }
  }));
} finally { await browser.close(); }
