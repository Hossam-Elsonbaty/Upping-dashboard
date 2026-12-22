import { roleCookies } from "./auth-setup";
import { test, expect, type APIRequestContext, type APIResponse, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { capture } from "./capture";
import { messages } from "../src/lib/i18n";
import type { ProductDetail, ProductRow } from "../src/lib/api/catalog-types";
import type { components } from "../src/lib/admin.generated";

const admin = "/api/admin/v1";
const store = "/api/store/v1";
const headers = { Origin: "https://localhost:4175" };
const owner = process.env.UPPING_OWNER_EMAIL || "owner@upping.test";
const password = process.env.UPPING_OWNER_PASSWORD;
const t = messages.en;
const phone = "01012345678";
const street = "Test Garden Street";
const name = "=2+3";
const button = (page:Page, name:string) => page.getByRole("button",{name,exact:true});
async function checked(r: APIResponse) {
  if (!r.ok()) throw Error(r.url() + " " + r.status() + " " + (await r.text()).slice(0,250));
  return r;
}
async function get(req: APIRequestContext, path: string) {
  return (await checked(await req.get(admin + path))).json();
}
async function login(req:APIRequestContext,email:string, pass=password) {
  return (await checked(await req.post(admin+"/auth/login",{headers,data:{email,password:pass}}))).json();
}
async function fixture(req: APIRequestContext) {
  const rows: ProductRow[] = (await get(req,"/products?limit=100&sellOnline=true")).items;
  for(const row of rows.filter(r=>r.status==="active" && r.sellOnline && r.priceFrom < 500 && r.onHand >= 5).sort((a,b)=>a.priceFrom-b.priceFrom)) {
    const product: ProductDetail = await get(req,"/products/"+row.id);
    for (const variant of product.variants.filter(v=>v.isActive && v.price > 0 && v.onHand >= 5)) {
      const items = [{variantId:variant.id,quantity:1}];
      const quote = await req.post(store+"/checkout/quote",{headers,data:{items}});
      if (quote.status() === 409) continue;
      await checked(quote);
      return {product,variant,items};
    }
  }
  throw Error("Seed a product with sufficient stock");
}
async function place(req: APIRequestContext) {
  const item=await fixture(req);
  const data = {items:item.items,contact:{name,email:"buyer@upping.test",phone},
    address:{fullName:name,phone,governorate:"Cairo",city:"Cairo",street,building:"12",apartment:"4",notes:""},locale:"en",notes:""};
  const result=await checked(await req.post(store+"/orders",{headers:{...headers,"Idempotency-Key":randomUUID()},data}));
  const {orderNumber}=await result.json();
  expect(orderNumber).toBeTruthy();
  return {...item,orderNumber};
}
async function transition(page:Page, action:string, status:string){
  await button(page,action).click();
  const dialog=page.getByRole("dialog");
  if(status==="shipped"){
    await dialog.locator("[name=carrier]").fill("Courier");
    await dialog.locator("[name=trackingNumber]").fill("TEST123");
  }
  if(status==="cancelled") await dialog.locator("textarea").fill("Customer request");
  const result=page.waitForResponse(r=>r.url().endsWith("/status") && r.request().method()==="POST");
  await dialog.getByRole("button",{name:t.confirmAction}).click();
  expect(await (await result).json()).toMatchObject({status});
  await expect(dialog).toHaveCount(0);
  const audit=await get(page.request,"/audit?entity=SalesOrder&action=modified&limit=100");
  expect(audit.items).toEqual(expect.arrayContaining([expect.objectContaining({
    after:expect.objectContaining({orderNumber:new URL(page.url()).pathname.split("/").pop(),status})
  })]));
}
let session: Awaited<ReturnType<APIRequestContext["storageState"]>>["cookies"];
let order:string;
test.beforeAll(async ({request})=>{

  session=(await request.storageState()).cookies;
  order=(await place(request)).orderNumber;
});
test.beforeEach(async ({page,baseURL})=>{
  await page.context().addCookies([{name:"upping_admin_locale",value:"en",url:baseURL!}]);
});

for(const role of ["Owner","Admin","SalesManager","ContentEditor","Warehouse"]){
  test(role+" navigation, access boundaries and delivery contacts",async({page,baseURL})=>{
    if(role==="Owner") await page.context().addCookies(session);
    else { await page.context().clearCookies(); await page.context().addCookies(await roleCookies(role)); }
    await page.context().addCookies([{name:"upping_admin_locale",value:"en",url:baseURL!}]);
    const fulfillment=role!=="ContentEditor";
    const directory=fulfillment && role!=="Warehouse";
    const settings=role==="Owner"||role==="Admin";
    await page.goto("/profile");
    await expect(page.locator('nav a[href="/'+(fulfillment?"orders":"products")+'"]').first()).toBeVisible();
    for(const [path,visible] of Object.entries({orders:fulfillment,customers:directory,settings,staff:role==="Owner","audit-log":settings})){
      const link=page.locator('nav a[href="/'+path+'"]');
      if(visible) await expect(link.first()).toBeVisible();
      else await expect(link).toHaveCount(0);
    }
    for(const path of ["/customers","/customers/export"]){
      const r=await page.request.get(admin+path);
      expect(r.status()).toBe(directory?200:403);
      if(!directory) expect(await r.text()).not.toContain(phone);
      else if(path.endsWith("export")) expect(await r.text()).toContain('"Phone","Address"');
      else expect((await r.json()).items[0]).toEqual(expect.objectContaining({phone:expect.any(String),address:expect.any(String)}));
    }
    if(role!=="Owner"){
      await page.goto(directory?"/staff":"/customers");
      await expect(page.getByText("403",{exact:true})).toBeVisible();
    }
    const url="/orders/"+order;
    if(!fulfillment){
      expect((await page.request.get(admin+url)).status()).toBe(403);
      expect((await page.request.get(admin+"/orders/export")).status()).toBe(403);
      return;
    }
    await page.goto(url);
    await expect(page.locator("main")).toContainText(phone.slice(1));
    await expect(page.locator("main")).toContainText(street);
    const csv=await (await checked(await page.request.get(admin+"/orders/export"))).text();
    expect(csv).not.toContain(phone.slice(1));
    expect(csv).not.toContain(street);
    expect(csv).toContain("\"'=2+3\"");
    if(role==="Warehouse") await expect(button(page,t.cancelOrder)).toHaveCount(0);
  });
}

test.describe("Operations",()=>{
  test.beforeEach(async({page})=>{await page.context().addCookies(session)});
  test("Placed totals, new-orders badge, invoice and COD delivery",async({page})=>{
    const req=page.request;
    const {orderNumber}=await place(req);
    await page.goto("/orders");
    const list=await get(req,"/orders?status=placed");
    const summary=await get(req,"/dashboard/summary");
    expect(summary.awaitingAction).toBe(list.total);
    expect(summary.ordersByStatus.placed).toBe(list.total);
    expect(summary.ordersByStatus).toEqual(list.counts);
    expect(summary.salesByChannel.online + summary.salesByChannel.pos).toBeCloseTo(summary.salesToday);
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    expect(summary.ordersToday).toBe((await get(req,"/orders?from="+today+"&to="+today)).total);
    await expect(page.getByRole("link",{name:t.newOrders+" ("+list.total+")"})).toBeVisible();
    await page.goto("/orders/print?kind=invoice&ids="+orderNumber);
    await expect(page.locator(".print-document")).toContainText((await get(req,"/settings")).contactEmail);
    await page.goto("/orders/"+orderNumber);
    await transition(page,t.ship,"shipped");
    await transition(page,t.out_for_delivery,"out_for_delivery");
    await transition(page,t.deliver,"delivered");
    expect(await get(req,"/orders/"+orderNumber)).toMatchObject({paymentStatus:"collected"});
    await expect(page.getByRole("link",{name:t.newOrders+" ("+(list.total-1)+")"})).toBeVisible();
  });
  test("Cancellation restores stock on the product stock tab",async({page})=>{
    const {orderNumber,product,variant}=await place(page.request);
    async function stock(n:number){
      await page.goto("/products/"+product.id);
      await page.getByRole("tab",{name:t.stock,exact:true}).click();
      await expect(page.locator("span").filter({hasText:t.onHand}).locator("strong").filter({hasText:new RegExp("^"+n+"$")}).first()).toBeVisible();
    }
    await stock(variant.onHand-1);
    await page.goto("/orders/"+orderNumber);
    await transition(page,t.cancelOrder,"cancelled");
    await stock(variant.onHand);
  });
  test("Shipping settings change the store quote and appear in audit",async({page})=>{
    const req=page.request;
    const {items}=await fixture(req);
    const quote=async()=> (await (await checked(await req.post(store+"/checkout/quote",{headers,data:{items}}))).json()).shipping;
    const original=await get(req,"/settings");
    expect(await quote()).toBe(original.shippingFee);
    try {
      await page.goto("/settings");
      await page.locator("[name=shippingFee]").fill(String(original.shippingFee+1));
      const result=page.waitForResponse(r=>r.url().endsWith("/settings")&&r.request().method()==="PATCH");
      await button(page,t.save).click();
      expect((await result).status()).toBe(200);
      expect(await quote()).toBe(original.shippingFee+1);
      const audit=await get(req,"/audit?limit=100");
      expect(audit.items.some((r:components["schemas"]["AuditRow"])=>/setting/i.test(r.entity))).toBe(true);
      await page.goto("/audit-log");
      await expect(page.locator("article").filter({hasText:/setting/i}).first()).toBeVisible();
    } finally {
      await checked(await req.patch(admin+"/settings",{headers,data:original}));
    }
  });
  test("Neutralize formula-like names in customer CSV",async({page})=>{
    const email="csv-"+randomUUID()+"@upping.test";
    await checked(await page.request.post(store+"/auth/register",{headers,data:{name,email,password:randomUUID(),phone,locale:"en",newsletter:false}}));
    const csv=await (await checked(await page.request.get(admin+"/customers/export?q="+encodeURIComponent(email)))).text();
    expect(csv).toContain("\"'=2+3\"");
  });
  test("Bilingual operations screens",async({page})=>{
    for(const [route,selector] of [["orders","text="+order],["customers",'[data-testid="customers-list"] a'],["settings","[name=shippingFee]"],["staff","text="+owner],["audit-log","article"]]){
      await page.goto("/"+route);
      await expect(page.locator(selector).first()).toBeVisible();
      await capture(page,route);
    }
  });
});

test("Owner reset email revokes sessions and recipient completes a single-use code",async({page, browser, baseURL})=>{
  await page.context().addCookies(session);
  const email="pw-test-"+randomUUID().slice(0,8)+"@upping.test";
  const initial=randomUUID();
  const recipient=await browser.newContext({baseURL,ignoreHTTPSErrors:true});
  await recipient.addCookies([{name:"upping_admin_locale",value:"en",url:baseURL!}]);
  try {
    await page.goto("/staff");
    await button(page,t.createStaffLabel).click();
    const create=page.getByRole("dialog");
    await create.locator("[name=name]").fill("Test Recipient");
    await create.locator("[name=email]").fill(email);
    await create.locator("[name=role]").selectOption("Warehouse");
    const created=page.waitForResponse(r=>r.url().endsWith(admin+"/staff") && r.request().method()==="POST");
    await create.getByRole("button",{name:t.confirmAction}).click();
    const result=await created;
    expect(result.status()).toBe(201);
    expect(result.request().postDataJSON()).toEqual({name:"Test Recipient",email,role:"Warehouse"});
    const {id}=await result.json();
    await expect(page.getByText(t.staffCreatedEmail).first()).toBeVisible();
    const setupCode=execFileSync("dotnet",["run","--no-build","--project","e2e-live/outbox","--",id,email],{encoding:"utf8"}).trim();


    await page.goto("/staff?q="+email);
    const setup=await recipient.newPage();
    await setup.goto("/reset-password");
    await setup.locator("[name=email]").fill(email);
    await setup.locator("[name=code]").fill(setupCode);
    await setup.locator("[name=newPassword]").fill(initial);
    await setup.locator("[name=confirmation]").fill(initial);
    await button(setup,t.resetTitle).click();
    await expect(setup).toHaveURL(/\/login$/);
    await setup.locator("[name=email]").fill(email);
    await setup.locator("[name=password]").fill(initial);
    await button(setup,t.signIn).click();
    await expect(setup).toHaveURL(/\/products|\/$|\/profile|\/orders/);
    const row=page.locator("article").filter({hasText:email});
    await row.getByRole("button",{name:t.resetStaffPasswordLabel}).click();
    const dialog=page.getByRole("dialog");
    await expect(dialog.locator("input")).toHaveCount(0);
    const sent=page.waitForResponse(r=>r.url().endsWith("/staff/"+id+"/reset-password"));
    await dialog.getByRole("button",{name:t.confirmAction}).click();
    const response=await sent;
    expect(response.status()).toBe(204);
    expect(response.request().postData()).toBeNull();
    await expect(page.getByText(t.sentReset).first()).toBeVisible();
    expect((await recipient.request.get(admin+"/auth/me")).status()).toBe(401);
    const code=execFileSync("dotnet",["run","--no-build","--project","e2e-live/outbox","--",id,email],{encoding:"utf8"}).trim();
    if (!/^\d{6}$/.test(code)) throw Error("Invalid development email");
    await recipient.clearCookies();
    await recipient.addCookies([{ name: "upping_admin_locale", value: "en", url: baseURL! }]);
    const reset=await recipient.newPage();
    await reset.goto("/reset-password");
    await capture(reset,"reset-password");
    const newPassword=randomUUID();
    await reset.locator("[name=email]").fill(email);
    await reset.locator("[name=newPassword]").fill(newPassword);
    await reset.locator("[name=confirmation]").fill(newPassword);
    await reset.locator("[name=code]").fill(code==="000000"?"111111":"000000");
    await button(reset,t.resetTitle).click();
    await expect(reset.getByRole("alert").filter({hasText:t.invalidReset})).toBeVisible();
    await reset.locator("[name=code]").fill(code);
    await button(reset,t.resetTitle).click();
    await expect(reset).toHaveURL(/\/login$/);
    await login(recipient.request,email,newPassword);
    expect((await recipient.request.post(admin+"/auth/reset-password",{headers,data:{email,newPassword,code}})).status()).toBe(422);
    expect((await get(page.request,"/audit?action=reset-password")).items.length).toBeGreaterThanOrEqual(2);
  } finally {
    await recipient.close();
  }
});

