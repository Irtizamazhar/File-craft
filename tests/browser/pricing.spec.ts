import {expect,test} from '@playwright/test';

for(const path of ['/']){
  test(`shows only the free offer and contact option on ${path}`,async({page})=>{
    await page.route('**/api/plans',route=>route.fulfill({json:{
      plans:[
        {id:'free',max_file_bytes:15728640,max_task_bytes:47185920,max_files:12},
        {id:'pro',name:'Pro',enabled:1},
        {id:'business',name:'Business',enabled:1},
      ],
      currentPlan:'pro',authenticated:true,
    }}));
    await page.goto(path);
    const pricing=page.locator('.pricing-page');
    const cards=pricing.locator('.pricing-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0).getByRole('heading',{name:'Free',exact:true})).toBeVisible();
    await expect(cards.nth(0).getByText('$0',{exact:true})).toBeVisible();
    await expect(cards.nth(0).getByText('15 MB per file',{exact:true})).toBeVisible();
    await expect(cards.nth(0).getByRole('link',{name:'Start for free'})).toHaveAttribute('href','/tools');
    await expect(cards.nth(1).getByRole('heading',{name:"Let's Talk",exact:true})).toBeVisible();
    await expect(pricing.getByRole('group',{name:'Billing period'})).toHaveCount(0);
    await expect(pricing.getByText('Current plan',{exact:true})).toHaveCount(0);

    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      const bounds=await cards.evaluateAll(elements=>elements.map(element=>{
        const {top,bottom}=element.getBoundingClientRect();
        const actionBottom=element.querySelector('a')!.getBoundingClientRect().bottom;
        return {top,bottom,actionBottom};
      }));
      if(width<=700)expect(bounds[1].top).toBeGreaterThan(bounds[0].bottom);
      else{
        expect(bounds[1].top).toBe(bounds[0].top);
        expect(Math.abs(bounds[1].actionBottom-bounds[0].actionBottom)).toBeLessThan(2);
      }
    }

    await cards.nth(1).getByRole('link',{name:'Contact Us',exact:true}).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByLabel('Your message')).toBeVisible();
    await expect(page.getByRole('button',{name:'Send message'})).toBeEnabled();
  });
}

test('the pricing page previews both billing intervals without checkout',async({page})=>{
  const billingRequests:string[]=[];
  page.on('request',request=>{
    if(new URL(request.url()).pathname.startsWith('/api/billing/'))billingRequests.push(request.url());
  });
  await page.goto('/pricing');
  const pricing=page.locator('.pricing-page');
  const cards=pricing.locator('.pricing-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('$0');
  await expect(cards.nth(1)).toContainText('$3.99');
  await expect(cards.nth(2)).toContainText('$9.99');
  await pricing.getByRole('radio',{name:'3 Months'}).check();
  await expect(cards.nth(1)).toContainText('$9.99');
  await expect(cards.nth(2)).toContainText('$24.99');
  await expect(pricing.getByText('Upcoming plan. Features and checkout are unavailable.')).toHaveCount(2);
  await expect(pricing.getByRole('link',{name:'Refund Policy'})).toHaveAttribute('href','/refund-policy');
  await expect(pricing.getByRole('button',{name:/subscribe|buy|checkout/i})).toHaveCount(0);
  expect(billingRequests).toEqual([]);
});
