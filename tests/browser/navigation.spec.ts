import {expect,test} from '@playwright/test';

const labels=['All tools','PDF tools','Convert'];

test('workspace links appear only after the session identifies a user',async({page,isMobile})=>{
  test.skip(isMobile,'Checks all requested widths with one browser context');
  let resolveSession!:()=>void;
  const pendingSession=new Promise<void>(resolve=>{resolveSession=resolve});
  let requests=0;
  await page.route('**/api/auth/me',async route=>{
    requests++;
    await pendingSession;
    await route.fulfill({json:{user:{id:'fixture',name:'Test User',email:'test@example.test',role:'user'}}});
  });
  const nav=page.getByRole('navigation',{name:'Workspace navigation'});
  await page.setViewportSize({width:320,height:900});
  try{
    await page.goto('/tools');
    await expect(nav.getByRole('link',{name:'Log in'})).toHaveAttribute('href','/login');
    await expect(nav.locator('a[href^="/dashboard"]')).toHaveCount(0);
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      if(width===1440)await expect(nav).toBeHidden();
      else{
        await expect(nav).toBeVisible();
        const bounds=(await nav.boundingBox())!;
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
      }
    }
  }finally{resolveSession();}
  await page.setViewportSize({width:390,height:900});
  await expect(nav.getByRole('link',{name:'Recent'})).toHaveAttribute('href','/dashboard#recent-activity');
  await expect(nav.getByRole('link',{name:'Account'})).toHaveAttribute('href','/dashboard');
  await expect(nav.getByRole('link',{name:'Log in'})).toHaveCount(0);
  expect(requests).toBe(1);
  const dashboard=await page.request.get('/dashboard',{maxRedirects:0});
  expect(dashboard.status()).toBe(307);
  expect(dashboard.headers().location).toBe('/login');
});

test('desktop mouse switches disclosures, crosses into the panel and follows a link',async({page,isMobile})=>{
  test.skip(isMobile,'Mouse behavior requires a desktop mouse profile');
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/');
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  const button=(name:string)=>nav.getByRole('button',{name,exact:true});
  const select=async(name:string)=>{
    await button(name).hover();
    await expect(button(name)).toHaveAttribute('aria-expanded','true');
    await expect(nav.locator('.nav-dropdown-panel:visible')).toHaveCount(1);
  };
  await select(labels[0]);
  const panel=nav.locator('.nav-dropdown-panel:visible');
  await panel.getByRole('link',{name:'Remove Background'}).hover();
  await expect(panel).toBeVisible();
  await select(labels[1]);
  await select(labels[2]);
  await page.getByRole('heading',{level:1}).hover();
  await expect(button(labels[2])).toHaveAttribute('aria-expanded','false');
  await select(labels[0]);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await button(labels[0]).click();
  await expect(panel).toBeVisible();
  await panel.getByRole('link',{name:'Remove Background'}).click();
  await expect(page).toHaveURL(/\/remove-background$/);
  await expect(panel).toHaveCount(0);
});

test('keyboard keeps focus in disclosures and Escape restores it',async({page,isMobile})=>{
  test.skip(isMobile,'Uses keyboard navigation in the desktop layout');
  await page.setViewportSize({width:1024,height:900});
  await page.goto('/');
  const trigger=page.getByRole('button',{name:'All tools',exact:true});
  await page.locator('header .brand').focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  const firstLink=page.locator('#menu-All-tools').getByRole('link',{name:'All tools',exact:true});
  await expect(firstLink).toBeFocused();
  await page.getByRole('button',{name:'PDF tools',exact:true}).hover();
  await expect(firstLink).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Shift+Tab');
  await expect(trigger).toHaveAttribute('aria-expanded','false');
});

test('touch expands and collapses categories without hovering',async({page,hasTouch})=>{
  test.skip(!hasTouch,'Uses a touchscreen browser profile');
  await page.goto('/');
  await page.getByRole('button',{name:'Open navigation'}).tap();
  const dialog=page.getByRole('dialog',{name:'Navigation'});
  const pdf=dialog.locator('summary').getByText('PDF tools',{exact:true});
  const convert=dialog.locator('summary').getByText('Convert',{exact:true});
  const merge=dialog.getByRole('link',{name:'Merge PDF',exact:true});
  await pdf.tap();
  await expect(merge).toBeVisible();
  await pdf.tap();
  await expect(merge).toBeHidden();
  await pdf.tap();
  await expect(merge).toBeVisible();
  await convert.tap();
  await expect(merge).toBeHidden();
  await dialog.getByRole('link',{name:'Word to PDF',exact:true}).tap();
  await expect(page).toHaveURL(/\/tools\/docx-to-pdf$/);
  await expect(page.getByRole('button',{name:'Open navigation'})).toHaveAttribute('aria-expanded','false');
});
test('menu bounds and existing destinations at all requested widths',async({page,isMobile})=>{
  test.skip(isMobile,'Exercises both viewport layouts in one desktop profile');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  for(const width of [360,390,768,1024,1440,1920]){
    await page.setViewportSize({width,height:900});
    if(width<=900){
      await page.getByRole('button',{name:'Open navigation'}).click();
      const dialog=page.getByRole('dialog');
      const bounds=(await dialog.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
      await dialog.getByRole('button',{name:'Close navigation'}).click();
      continue;
    }
    for(const label of labels){
      const trigger=nav.getByRole('button',{name:label,exact:true});
      await trigger.hover();
      const panel=nav.locator('.nav-dropdown-panel:visible');
      await expect(panel).toHaveCount(1);
      const bounds=await panel.boundingBox();
      expect(bounds?.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width);
      expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(900);
      expect(await panel.evaluate(element=>{
        const bounds=element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(bounds.x+15,bounds.y+15));
      })).toBe(true);
    }
  }
  for(const href of await nav.locator('.nav-dropdown-panel a').evaluateAll(links=>[...new Set(links.map(a=>a.getAttribute('href')))])){
    expect((await page.request.get(href!)).ok(),href!).toBe(true);
  }
});

test.describe('touch at desktop width',()=>{
  test.use({hasTouch:true,isMobile:false,viewport:{width:1024,height:900}});
  test('desktop disclosures still toggle with taps',async({page})=>{
    await page.goto('/');
    const trigger=page.getByRole('button',{name:'PDF tools',exact:true});
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-expanded','true');
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-expanded','false');
  });
});
