import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { chromium, request } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.UPPING_DASHBOARD_URL || "http://localhost:4175";
if (!process.env.UPPING_OWNER_PASSWORD) throw new Error("Set UPPING_OWNER_PASSWORD for the isolated seed");
const api = await request.newContext({ baseURL:base, extraHTTPHeaders:{Origin:base}, ignoreHTTPSErrors:true });
const login = await api.post("/api/admin/v1/auth/login",{data:{email:process.env.UPPING_OWNER_EMAIL || "dashboard-owner@upping.test",password:process.env.UPPING_OWNER_PASSWORD}});
if (!login.ok()) throw new Error("Login failed: " + login.status());
const cookies = (await api.storageState()).cookies;
const chrome = await chromeLauncher.launch({chromePath:process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",chromeFlags:["--headless","--no-sandbox","--disable-dev-shm-usage"]});
try {
  const browser=await chromium.connectOverCDP("http://localhost:"+chrome.port);
  await browser.contexts()[0].addCookies(cookies);
  const results=[];
  for (const path of ["/products/import","/products/update","/products/bulk-edit","/settings/website-price-list"]) {
    const run=await lighthouse(base+path,{port:chrome.port,output:"json",onlyCategories:["performance","accessibility"],formFactor:"mobile",screenEmulation:{mobile:true,width:390,height:844,deviceScaleFactor:1,disabled:false},disableStorageReset:true});
    if (!run) throw new Error("Lighthouse returned no result");
    results.push({path,performance:run.lhr.categories.performance.score,accessibility:run.lhr.categories.accessibility.score,version:run.lhr.lighthouseVersion});
  }
  await mkdir("evidence/product-tools",{recursive:true});
  await writeFile("evidence/product-tools/lighthouse-mobile.json",JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
} finally { await chrome.kill(); await api.dispose(); }

