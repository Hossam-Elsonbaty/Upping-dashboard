import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { workbook } from "./product-tools-fixture";
import { inflateRawSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
const base = "/api/admin/v1";
let cookies: Awaited<ReturnType<BrowserContext["cookies"]>>;
test.beforeAll(async ({request}) => {
  if (!process.env.UPPING_OWNER_PASSWORD) throw new Error("Set UPPING_OWNER_PASSWORD for the isolated seeded API");
  const r = await request.post(base + "/auth/login", {data:{email:process.env.UPPING_OWNER_EMAIL || "dashboard-owner@upping.test",password:process.env.UPPING_OWNER_PASSWORD}});
  expect(r.status()).toBe(200);
  cookies = (await request.storageState()).cookies;
});
test.beforeEach(async ({page}) => {
  await page.context().addCookies(cookies);
  await page.context().addCookies([{name:"upping_admin_locale",value:"en",url:"http://localhost:4175"}]);
});
async function shots(page:Page, name:string) {
  if (process.env.UPPING_SCREENSHOTS !== "1") return;
  const viewport=page.viewportSize();
  for (const locale of ["en","ar"] as const) {
    const html=page.locator("html");
    const dialog=page.getByRole("dialog");
    const reopen=await dialog.count() > 0;
    if (reopen) await page.keyboard.press("Escape");
    if (await html.getAttribute("lang") !== locale) await page.getByRole("button",{name:locale.toUpperCase(),exact:true}).first().click();
    await expect(html).toHaveAttribute("lang",locale);
    if (reopen || name === "export-dialog") await page.getByRole("button",{name:/^Export$|^تصدير$/}).click();
    for (const width of [390,1280]) {
      await page.setViewportSize({width,height:width===390?844:900});
      await page.evaluate(async()=>{window.scrollTo(0,0);await document.fonts.ready;});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await page.screenshot({path:`evidence/product-tools/${name}-${locale}-${width}.png`,fullPage:true,animations:"disabled"});
    }
  }
  if (await page.getByRole("dialog").count()) await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"EN",exact:true}).first().click();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  if (name === "export-dialog") await page.getByRole("button",{name:"Export",exact:true}).click();
  await page.setViewportSize(viewport || {width:1280,height:900});
}
function file(rows:string[][]) { return {name:"synthetic.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:workbook(rows)}; }
function unzip(data:Buffer) {
  const out:Record<string,string>={}; let pos=0;
  while (pos+30<data.length && data.readUInt32LE(pos)===0x04034b50) {
    const method=data.readUInt16LE(pos+8), size=data.readUInt32LE(pos+18), n=data.readUInt16LE(pos+26), extra=data.readUInt16LE(pos+28);
    const name=data.subarray(pos+30,pos+30+n).toString(), start=pos+30+n+extra;
    const bytes=data.subarray(start,start+size);
    out[name]=(method===8?inflateRawSync(bytes):bytes).toString();
    pos=start+size;
  }
  return out;
}
test("Import preview, refresh, apply and download report", async ({page}) => {
  const name="Synthetic dashboard import " + Date.now();
  await page.goto("/products/import");
  await page.locator('input[type=file]').setInputFiles(file([["الصنف عربي","الصنف انجليزي","سعر جمهور","التكلفة","قطاعي "],["منتج تجريبي " + name,name,"100","50","80"]]));
  await expect(page.getByText(name,{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText(name,{exact:true})).toBeVisible();
  await shots(page,"import-preview");
  await page.getByRole("button",{name:/Continue|متابعة/}).click();
  await page.getByRole("button",{name:/Confirm and apply|تأكيد وتطبيق/}).click();
  await expect(page.getByRole("button",{name:/Download report|تنزيل التقرير/})).toBeVisible();
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:/Download report|تنزيل التقرير/}).click();
  expect((await download).suggestedFilename()).toMatch(/xlsx$/);
  const rows=await (await page.request.get(base+"/products/bulk",{params:{search:name}})).json();
  expect(rows.items[0].sellOnline).toBe(false);
});
test("Excel update shows field diff and applies without changing stock", async ({page}) => {
  const name="Synthetic updated name " + Date.now();
  const data=await (await page.request.get(base+"/products/bulk",{params:{limit:1}})).json();
  const row=data.items[0];
  await page.goto("/products/update");
  await page.locator('input[type=file]').setInputFiles(file([["SKU","Name (EN)","Public price","Quantity"],[row.sku,name,String((row.price||100)+50),"999999"]]));
  await expect(page.getByText(name,{exact:false}).first()).toBeVisible();
  await shots(page,"update-diff");
  await page.getByRole("button",{name:/Continue|متابعة/}).click();
  await page.getByRole("button",{name:/Confirm and apply|تأكيد وتطبيق/}).click();
  await expect(page.getByRole("button",{name:/Download report|تنزيل التقرير/})).toBeVisible();
  const after=await (await page.request.get(base+"/products/bulk",{params:{search:row.sku}})).json();
  expect(after.items[0].quantity).toBe(row.quantity);
  expect(after.items[0].nameEn).toBe(name);
});
test("Bulk grid highlights changes, warns and saves", async ({page}) => {
  await page.goto("/products/bulk-edit");
  const input=page.locator("input[data-grid-field]").first();
  await expect(input).toBeVisible();
  await shots(page,"bulk-grid");
  await input.fill("Synthetic Arabic name");
  await expect(page.getByText(/unsaved changes|تغييرات غير محفوظة/)).toBeVisible();
  await page.getByRole("button",{name:/^Save$|^حفظ$/}).click();
  await expect(page.getByText(/unsaved changes|تغييرات غير محفوظة/)).toHaveCount(0);
});
test("Bulk conflict retains the failed row", async ({page}) => {
  await page.goto("/products/bulk-edit");
  const input=page.locator("input[data-grid-field]").first();
  await expect(input).toBeVisible();
  await input.fill("اسم متعارض");
  const data=await (await page.request.get(base+"/products/bulk",{params:{limit:1}})).json();
  const row=data.items[0];
  const update=await page.request.patch(base+"/products/bulk",{data:[{variantId:row.variantId,rowVersion:row.rowVersion,nameAr:"اسم آخر"}]});
  expect(update.ok()).toBeTruthy();
  await page.getByRole("button",{name:"Save",exact:true}).click();
  await expect(page.getByText("conflict",{exact:true})).toBeVisible();
  await expect(page.getByText(/unsaved changes/)).toBeVisible();
});
test("Export downloads Arabic and English sheets with matching directions", async ({page}) => {
  await page.goto("/products");
  await page.getByRole("button",{name:"Export",exact:true}).click();
  await shots(page,"export-dialog");
  for (const language of ["ar","en"]) {
    await page.getByLabel(/File language|لغة الملف/).selectOption(language);
    const download=page.waitForEvent("download");
    await page.getByRole("button",{name:/Download export|تنزيل التصدير/}).click();
    const result=await download;
    expect(result.suggestedFilename()).toMatch(/xlsx$/);
    const entries=unzip(await readFile((await result.path())!));
    expect(entries["xl/workbook.xml"]).toContain("Products");
    if (language === "ar") expect(entries["xl/worksheets/sheet1.xml"].includes('rightToLeft="1"')).toBeTruthy();
    else expect(entries["xl/worksheets/sheet1.xml"].includes('rightToLeft="1"')).toBeFalsy();
    const strings=Object.values(entries).join("");
    expect(strings).toContain(language==="ar"?"سعر جمهور":"Public price");
    if (language === "ar") await page.getByRole("button",{name:"Export",exact:true}).click();
  }
});
test("Owner previews website list with warning and typed confirmation", async ({page}) => {
  const grid=await (await page.request.get(base+"/products/bulk",{params:{limit:1}})).json();
  const row=grid.items[0];
  const price=await page.request.patch(base+"/products/bulk",{data:[{variantId:row.variantId,rowVersion:row.rowVersion,price:100,tiers:{retail:50}}]});
  expect((await price.json())[0].status).toBe("updated");
  await page.goto("/settings/website-price-list");
  await expect(page.getByRole("heading",{name:"Coverage"})).toBeVisible();
  await page.getByRole("combobox").selectOption("retail");
  await page.getByRole("button",{name:"Preview change"}).click();
  await expect(page.getByRole("heading",{name:"Change preview"})).toBeVisible();
  await expect(page.getByRole("alert").filter({hasText:"below the public price"})).toBeVisible();
  const confirm=page.getByRole("button",{name:"Confirm website list"});
  await expect(confirm).toBeDisabled();
  await shots(page,"website-preview");
  await page.getByRole("textbox").fill("Retail");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByText(/Website list updated/)).toBeVisible();
  const reset=await page.request.post(base+"/settings/website-price-list/preview",{data:{code:"public"}});
  const preview=await reset.json();
  expect((await page.request.put(base+"/settings/website-price-list",{data:{code:"public",confirm:true,previewToken:preview.previewToken}})).ok()).toBeTruthy();
});
test("Role permissions hide import and owner settings", async ({page,request}) => {
  const r=await request.post(base+"/auth/login",{data:{email:"salesmanager@upping.test",password:process.env.UPPING_OWNER_PASSWORD}});
  expect(r.status()).toBe(200);
  await page.context().clearCookies();
  await page.context().addCookies((await request.storageState()).cookies);
  await page.goto("/products");
  await expect(page.getByRole("button",{name:/^Export$|^تصدير$/})).toBeVisible();
  await expect(page.getByRole("link",{name:/^Import$|^استيراد$/})).toHaveCount(0);
  await page.goto("/settings/website-price-list");
  await expect(page.getByText("403",{exact:true})).toBeVisible();
});
test("Content editor and warehouse cannot view private prices", async ({page,request}) => {
  for (const role of ["contenteditor","warehouse"]) {
    const login=await request.post(base+"/auth/login",{data:{email:role+"@upping.test",password:process.env.UPPING_OWNER_PASSWORD}});
    expect(login.status()).toBe(200);
    const data=await (await request.get(base+"/products/bulk",{params:{limit:1}})).json();
    expect(data.items[0].costPrice).toBeFalsy();
    expect(data.items[0].tiers).toBeFalsy();
    await page.context().clearCookies();
    await page.context().addCookies((await request.storageState()).cookies);
    await page.goto("/products");
    await expect(page.getByRole("button",{name:/^Export$|^تصدير$/})).toBeVisible();
    await expect(page.getByRole("link",{name:/^Import$|^استيراد$/})).toHaveCount(0);
  }
});
test("Publish readiness filters include missing price", async ({page}) => {
  await page.goto("/products");
  await page.getByLabel("Publish readiness").selectOption("price");
  await expect(page.getByLabel("Publish readiness")).toHaveValue("price");
  await expect(page.getByRole("heading",{name:"Products",exact:true})).toBeVisible();
});
test("Product tools fit mobile and desktop and pass WCAG checks", async ({page}) => {
  for (const path of ["/products/import","/products/update","/products/bulk-edit","/settings/website-price-list"]) {
    await page.goto(path);
    for (const locale of ["en","ar"] as const) {
      if (await page.locator("html").getAttribute("lang") !== locale) {
        await page.getByRole("button",{name:locale.toUpperCase(),exact:true}).first().click();
      }
      await expect(page.locator("html")).toHaveAttribute("lang",locale);
      for (const width of [390,1280]) {
        await page.setViewportSize({width,height:width===390?844:900});
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      }
      const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze();
      expect(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,html:n.html}))})),path+" "+locale).toEqual([]);
    }
  }
});

