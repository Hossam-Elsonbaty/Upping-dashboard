import {test, expect} from "@playwright/test";
import {demoSession} from "./session";
for (const role of ["owner","admin","sales","warehouse"]) {
  test("fulfillment contact on order and packing slip for "+role,async({page})=>{
    await demoSession(page,"en",role);
    const order="UP-48219", phone="01012345670", address="12 شارع النيل، القاهرة";
    await page.goto("/orders/"+order);
    await expect(page.getByText(phone,{exact:true})).toBeVisible();
    await expect(page.getByText(address,{exact:true})).toBeVisible();
    await expect(page.getByRole("link",{name:"Call",exact:true})).toHaveAttribute("href","tel:+201012345670");
    const whatsapp=new URL((await page.getByRole("link",{name:"WhatsApp"}).getAttribute("href"))!);
    expect(whatsapp.origin+whatsapp.pathname).toBe("https://wa.me/201012345670");
    expect(whatsapp.searchParams.get("text")).toContain(order);
    await page.goto("/orders/print?kind=packing&ids="+order);
    await expect(page.getByText(phone,{exact:true})).toBeVisible();
    await expect(page.getByText(address,{exact:true})).toBeVisible();
  });
}
