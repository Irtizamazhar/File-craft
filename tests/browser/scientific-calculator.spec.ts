import {expect,test,type Page} from '@playwright/test';

const path='/scientific-calculator';
const input=(page:Page)=>page.getByRole('textbox',{name:'Calculation'});
const key=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});

async function openCalculator(page:Page){
  await page.goto(path);
  await expect(async()=>{
    await key(page,'clear all').click();
    expect(await page.getByTestId('calc-status').textContent()).toBe('Cleared.');
  }).toPass({timeout:10000});
}

async function calculate(page:Page,expression:string,result:number){
  await input(page).fill(expression);
  await input(page).press('Enter');
  await expect(page.getByTestId('calc-status')).toContainText('Result: ');
  expect(Number(await input(page).inputValue())).toBeCloseTo(result,10);
}

test('preserves calculator arithmetic, scientific functions and keyboard semantics',async({page})=>{
  await openCalculator(page);
  const degreeCases:[string,number][]=[
    ['2+2',4],['12*8',96],['100/4',25],['sin(30)',.5],['cos(60)',.5],['log(100)',2],
    ['sin(30)+log(100)',2.5],['sqrt(144)',12],['2^8',256],['5!',120],['2+3*4',14],
    ['(2+3)*4',20],['-1.5+0.2',-1.3],['50%',.5],['200*10%',20],['asin(.5)',30],
    ['acos(.5)',60],['atan(1)',45],['sinh(1)',Math.sinh(1)],['cosh(1)',Math.cosh(1)],
    ['tanh(1)',Math.tanh(1)],['ln(e)',1],['log2(8)',3],['exp(1)',Math.E],['10^(3)',1000],
    ['abs(-8)',8],['cbrt(-27)',-3],['root(81,4)',3],['4^(-1)',.25],['3E8',3e8]
  ];
  for(const [expression,result] of degreeCases)await calculate(page,expression,result);
  await page.getByRole('radio',{name:'Degrees (DEG)'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio',{name:'Radians (RAD)'})).toBeChecked();
  await calculate(page,'sin(pi/2)',1);
  await calculate(page,'Ans+5',6);

  for(const expression of ['1/0','2+*3']){
    await input(page).fill(expression);
    await input(page).press('Enter');
    await expect(page.getByTestId('calc-error')).toBeVisible();
    await expect(input(page)).toHaveValue(expression);
  }

  await input(page).press('Escape');
  await expect(input(page)).toHaveValue('');
  await expect(page.getByTestId('calc-error')).toHaveCount(0);
  await input(page).pressSequentially('12+8');
  await input(page).press('=');
  await expect(input(page)).toHaveValue('20');
});

test('keeps memory, advanced keys and history reuse available on screen',async({page,hasTouch})=>{
  await openCalculator(page);
  const activate=async(name:string)=>{
    const button=key(page,name);
    if(hasTouch)await button.tap();
    else await button.click();
  };
  const advanced=page.getByRole('button',{name:'Advanced functions'});
  if(await advanced.isVisible()){
    await expect(advanced).toHaveAttribute('aria-expanded','false');
    await expect(key(page,'inverse sine')).toBeHidden();
    await advanced.click();
    await expect(advanced).toHaveAttribute('aria-expanded','true');
  }
  const extras=['inverse sine','inverse cosine','inverse tangent','hyperbolic sine','hyperbolic cosine',
    'hyperbolic tangent','logarithm base 2','e to the power of','10 to the power of','absolute value',
    'cube root','nth root, enter root(x, n)','reciprocal','comma, separates the inputs of root and log','previous answer'];
  for(const name of extras)await expect(key(page,name)).toBeVisible();

  for(const name of ['nth root, enter root(x, n)','8','1','comma, separates the inputs of root and log','4','close bracket','equals'])await activate(name);
  await expect(input(page)).toHaveValue('3');
  await key(page,'previous answer').click();
  await key(page,'plus').click();
  await key(page,'1').click();
  await key(page,'equals').click();
  await expect(input(page)).toHaveValue('4');
  if(await advanced.isVisible())await advanced.click();

  await expect(key(page,'memory recall')).toBeDisabled();
  await key(page,'add to memory').click();
  await input(page).fill('1');
  await key(page,'subtract from memory').click();
  await key(page,'clear all').click();
  await key(page,'memory recall').click();
  await expect(input(page)).toHaveValue('3');
  await key(page,'backspace').click();
  await expect(input(page)).toHaveValue('');
  await key(page,'memory clear').click();
  await expect(key(page,'memory recall')).toBeDisabled();
  await page.keyboard.press('Tab');
  await key(page,'clear all').focus();
  expect(await key(page,'clear all').evaluate(button=>getComputedStyle(button).outlineStyle)).toBe('solid');

  await calculate(page,'12*8',96);
  await page.reload();
  const history=page.getByRole('button',{name:/History View all/});
  if(await history.isVisible()){
    await expect(history).toHaveAttribute('aria-expanded','false');
    await history.click();
  }
  const list=page.getByTestId('calc-history');
  await expect(list).toContainText('12*8');
  await list.getByRole('button',{name:/12\*8/}).click();
  await expect(input(page)).toHaveValue('12*8');
  await key(page,'clear all').click();
  await key(page,'Insert result 96').click();
  await expect(input(page)).toHaveValue('96');
  await key(page,'Clear history').click();
  await expect(list).toHaveCount(0);
  await page.reload();
  if(await history.isVisible())await history.click();
  await expect(key(page,'Clear history')).toBeDisabled();
});

const sizes=[[320,568],[360,640],[375,667],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1440,900],[844,390]];
for(const [width,height] of sizes)test(`calculator fits ${width} x ${height}`,async({page})=>{
  await page.setViewportSize({width,height});
  await openCalculator(page);
  await input(page).fill('12345+'.repeat(70)+'1');
  const primary=page.getByTestId('calc-primary');
  const pad=page.getByTestId('calc-pad');
  await expect(primary.getByRole('button')).toHaveCount(16);
  await expect(pad.getByRole('button')).toHaveCount(21);
  const boxes=await pad.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
    const {x,y,width,height}=button.getBoundingClientRect();
    return {x,y,width,height};
  }));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  const first=boxes.slice(0,4);
  expect(new Set(first.map(box=>box.x)).size).toBe(4);
  for(let row=0;row<5;row++)for(let column=0;column<4;column++){
    const box=boxes[row*4+column];
    expect(box.x).toBeCloseTo(first[column].x,1);
    expect(box.y).toBeCloseTo(boxes[row*4].y,1);
    expect(box.height).toBeGreaterThanOrEqual(44);
    if(row>0)expect(box.y).toBeGreaterThanOrEqual(boxes[(row-1)*4+column].y+44);
  }
  const equals=boxes.at(-1)!;
  expect(equals.x).toBeCloseTo(first[0].x,1);
  expect(equals.x+equals.width).toBeCloseTo(first[3].x+first[3].width,1);
  expect(equals.y).toBeGreaterThanOrEqual(boxes[16].y+44);
  await calculate(page,'1/3',1/3);
  expect(await input(page).evaluate(field=>field.scrollWidth)).toBeLessThanOrEqual(await input(page).evaluate(field=>field.clientWidth));
});
