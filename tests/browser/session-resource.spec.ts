import {expect,test} from '@playwright/test';
import mysql from 'mysql2/promise';

const databaseUrl=process.env.EDITGOO_TEST_DATABASE_URL;
const canonicalOrigin='https://www.editgoo.com';

test('guest dashboard access redirects to login',async({page})=>{
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button',{name:/account menu/i})).toHaveCount(0);
});

test('isolated registration, profile, plans, logout, login and expiry',async({page,baseURL})=>{
  test.skip(!databaseUrl,'Requires a dedicated loopback Editgoo test schema.');
  const database=new URL(databaseUrl!);
  const origin=new URL(baseURL!);
  const loopback=['localhost','127.0.0.1','[::1]'];
  if(!loopback.includes(database.hostname)||!loopback.includes(origin.hostname)||!/^\/editgoo_resource_test_[a-z0-9]+$/.test(database.pathname)){
    throw new Error('Use a dedicated loopback test app and schema.');
  }

  // The indexed fixture uses the production canonical origin. Keep the test HTTP traffic on loopback.
  await page.route(/\/api\/(?:auth\/(?:login|register|logout)|account)$/,async route=>{
    const response=await route.fetch({headers:{...route.request().headers(),origin:canonicalOrigin},maxRedirects:0});
    await route.fulfill({response});
  });

  const db=await mysql.createConnection(databaseUrl!);
  try{
    const email=crypto.randomUUID()+'@example.invalid';
    const password='Isolated-editgoo-password-9';
    const profile=page.locator('#profile');
    const settings=page.locator('#account-settings');
    let sessionRequests=0,plansRequests=0;
    page.on('request',request=>{
      const path=new URL(request.url()).pathname;
      if(path==='/api/auth/me')sessionRequests++;
      if(path==='/api/plans')plansRequests++;
    });
    await page.goto('/register');
    const cookieChoice=page.getByRole('region',{name:'Your cookie choices'});
    if(await cookieChoice.isVisible())await cookieChoice.getByRole('button',{name:'Reject',exact:true}).click();
    await expect.poll(()=>sessionRequests).toBe(1);
    await page.getByLabel('Full name',{exact:true}).fill('Resource Fixture');
    await page.getByLabel('Email address',{exact:true}).fill(email);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByLabel('Confirm password',{exact:true}).fill(password);
    await page.getByRole('checkbox').check();
    await page.getByRole('button',{name:'Create account'}).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(profile).toContainText(email);
    await expect(settings).toContainText('Current plan: free');
    expect(sessionRequests).toBe(2);
    expect(plansRequests).toBe(0);

    await db.execute('UPDATE subscriptions s JOIN users u ON u.id=s.user_id SET s.plan_id=? WHERE u.email=?',['pro',email]);
    const saveProfile=async(name:string)=>{
      await settings.getByLabel('Full name').fill(name);
      await settings.getByRole('button',{name:'Save profile'}).click();
      await expect(profile).toContainText(name);
      await expect(settings.getByRole('status')).toHaveText('Profile saved.');
    };
    await saveProfile('Updated Fixture');
    await expect(settings).toContainText('Current plan: pro');
    expect(sessionRequests).toBe(3);
    expect(plansRequests).toBe(0);

    // Exercise the existing /plans fallback when account details are temporarily unavailable.
    await page.route('**/api/auth/me',async route=>{
      const response=await route.fetch();
      const body=await response.json();
      await route.fulfill({response,json:{...body,account:null}});
    },{times:2});
    await saveProfile('Fallback Fixture');
    await expect.poll(()=>plansRequests).toBe(1);
    await expect(settings).toContainText('Current plan: pro');

    await page.route('**/api/plans',route=>route.fulfill({status:503,json:{error:'Fixture unavailable'}}),{times:1});
    await saveProfile('Unavailable Fixture');
    await expect(settings).toContainText('Current plan: Unavailable');
    await saveProfile('Recovered Fixture');
    await expect(settings).toContainText('Current plan: pro');
    expect(plansRequests).toBe(2);

    await page.getByRole('button',{name:/account menu/i}).click();
    await page.getByRole('menuitem',{name:'Sign out'}).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button',{name:/account menu/i})).toHaveCount(0);

    const login=page.getByRole('button',{name:'Log in',exact:true});
    await expect(login).toBeEnabled();
    await page.getByLabel('Email address',{exact:true}).fill(email);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await login.click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(profile).toContainText('Recovered Fixture');
    await expect(settings).toContainText('Current plan: pro');
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      await expect.poll(()=>page.locator('main').evaluate(main=>main.scrollWidth)).toBeLessThanOrEqual(width);
      // The existing signed-in global header overflows at 320px independently of the dashboard.
      if(width>320)await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await expect(settings.getByRole('button',{name:'Save profile'})).toBeVisible();
    }

    await db.execute('UPDATE sessions s JOIN users u ON u.id=s.user_id SET s.expires_at=UTC_TIMESTAMP() WHERE u.email=?',[email]);
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button',{name:/account menu/i})).toHaveCount(0);
  }finally{
    await db.end();
  }
});
