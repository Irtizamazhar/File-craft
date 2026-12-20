import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {chromium,devices} from '@playwright/test';

const base=new URL(process.env.EDITGOO_VALIDATION_ORIGIN??'http://localhost:3268');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname),'Use an isolated local production fixture.');
const origin=base.origin;
const artifacts='artifacts/agent-readiness';
await mkdir(artifacts,{recursive:true});
const request=(path,options={})=>fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(9000),...options});
const cacheHeaderFailures=[];
const types=['text/html','text/markdown','text/html','text/markdown;q=0, text/html','text/markdown;q=0.2, text/html;q=0.9','text/html;q=0.2, text/markdown;q=0.9'];
for(const [index,accept] of types.entries()){
  const response=await request('/',{headers:{Accept:accept}});
  assert.equal(response.status,200);
  const mime=response.headers.get('content-type');
  assert.match(mime,index===1||index===5?/^text\/markdown; charset=utf-8/i:/^text\/html/i);
  const vary=response.headers.get('vary');
  if(!/(?:^|,\s*)Accept(?:\s*,|$)/i.test(vary??''))cacheHeaderFailures.push({accept,mime,vary});
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal(response.headers.get('x-editgoo-negotiated'),null);
  const body=await response.text();
  if(index===1||index===5){
    assert.match(body,/^# Editgoo/);
    assert.equal(response.headers.get('x-middleware-rewrite'),null);
    assert.match(vary,/rsc/i);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  }else{
    assert.match(vary,/rsc/i);
    assert.match(body,/reference-hero/);
  }
  console.log('Home',response.status,mime,'Vary:',vary,'Cache-Control:',response.headers.get('cache-control'));
}
for(const order of [['text/html','text/markdown'],['text/markdown','text/html']]){
  const path='/?verification-order='+encodeURIComponent(order[0]);
  for(const accept of [...order,...order]){
    const response=await request(path,{headers:{Accept:accept}});
    assert.equal(response.status,200);
    assert.ok(response.headers.get('content-type').startsWith(accept));
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.match(response.headers.get('vary'),/(?:^|,\s*)Accept(?:\s*,|$)/i);
    await response.arrayBuffer();
  }
}
for(const path of ['/pricing','/terms','/privacy','/refund-policy','/pdf-tools','/tools/merge-pdf','/help','/guides/how-to-remove-an-image-background']){
  for(const accept of ['text/html','text/markdown']){
    const page=await request(path,{headers:{Accept:accept}});
    assert.equal(page.status,200,path);
    assert.ok(page.headers.get('content-type').startsWith(accept),path);
    await page.text();
  }
}
const flight=await request('/?_rsc=readiness',{headers:{RSC:'1',Accept:'text/markdown'}});
assert.equal(flight.status,200);
assert.doesNotMatch(flight.headers.get('content-type')??'',/^text\/markdown/i);
assert.match(flight.headers.get('cache-control'),/no-store/);
assert.match(flight.headers.get('vary'),/rsc/i);
await flight.arrayBuffer();
const dashboard=await request('/dashboard',{headers:{Accept:'text/markdown'}});
assert.doesNotMatch(dashboard.headers.get('content-type')??'',/text\/markdown/);
for(const path of ['/robots.txt','/llms.txt','/ads.txt','/sitemap.xml'])console.log(path,(await request(path)).status);
const cardResponse=await request('/.well-known/mcp/server-card.json');
assert.equal(cardResponse.status,200);
const card=await cardResponse.json();
assert.equal(card.remotes[0].url,origin+'/api/mcp');
const catalog=await (await request('/.well-known/ai-catalog.json')).json();
const currentCard=await fetch(catalog.entries[0].url);
assert.equal(currentCard.status,200);
assert.match(currentCard.headers.get('content-type'),/application\/mcp-server-card\+json/);
console.log('Server Card and AI Catalog',card.name,card.remotes[0].supportedProtocolVersions);
const client=new Client({name:'Editgoo release verification',version:'1.0.0'});
await client.connect(new StreamableHTTPClientTransport(new URL('/api/mcp',origin)));
try{
  const {tools}=await client.listTools();
  assert.equal(tools.length,8);
  for(const tool of tools){
    const args={search_tools:{query:'merge pdf'},get_tool_details:{slug:'merge-pdf'},get_supported_file_formats:{slug:'merge-pdf'}}[tool.name]??{};
    const result=await client.callTool({name:tool.name,arguments:args});
    assert.ok(!result.isError&&result.structuredContent,tool.name);
  }
  assert.ok((await client.callTool({name:'get_tool_details',arguments:{slug:'unknown-tool-123'}})).isError);
  console.log('SDK MCP client called all eight tools successfully.',client.getServerVersion());
}finally{await client.close()}

const requestJson={method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:'{}'};
assert.equal((await request('/api/mcp',{...requestJson,headers:{...requestJson.headers,Origin:'https://unrelated.invalid'}})).status,403);
assert.equal((await request('/api/mcp',{...requestJson,body:' '.repeat(17000)})).status,413);
assert.equal((await request('/api/mcp',{...requestJson,body:'{'})).status,400);
assert.equal((await request('/api/mcp')).status,405);

const browser=await chromium.launch({channel:'chromium',args:[
  '--enable-features=WebMCPTesting,DevToolsWebMCPSupport','--enable-blink-features=WebMCP,WebMCPTesting',
]});
try{
  for(const [label,device] of [['desktop',devices['Desktop Chrome']],['mobile',devices['Pixel 7']]]){
    const context=await browser.newContext(device);
    try{
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin);
      await page.locator('.reference-hero').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const organization=await page.locator('script[type="application/ld+json"]').evaluateAll(nodes=>nodes.map(node=>JSON.parse(node.textContent)).flat().find(schema=>schema['@type']==='Organization'));
      assert.equal(organization.name,'Editgoo');
      assert.equal(organization.url,'https://www.editgoo.com');
      assert.ok(organization.description&&organization.contactPoint);
      await page.screenshot({path:artifacts+'/homepage-'+label+'.png'});
      if(label==='desktop'){
        const data=await page.evaluate(async()=>{
          for(let attempt=0;attempt<100;attempt++){
            const context=document.modelContext;
            const tools=await context?.getTools?.();
            if(tools?.length===8){
              const inputs={search_tools:{query:'merge pdf'},get_tool_details:{slug:'merge-pdf'},get_supported_file_formats:{slug:'merge-pdf'}};
              const results=await Promise.all(tools.map(async tool=>[
                tool.name,await context.executeTool(tool,inputs[tool.name]??{}),
              ]));
              return Object.fromEntries(results);
            }
            await new Promise(resolve=>setTimeout(resolve,100));
          }
          throw new Error('Native WebMCP tools were not visible in Chromium.');
        });
        assert.match(JSON.stringify(data.search_tools),/https:\/\/www\.editgoo\.com\/tools\/merge-pdf/);
        assert.match(JSON.stringify(data.get_supported_file_formats),/\.pdf/);
        assert.match(JSON.stringify(data.get_business_information),/Editgoo/);
        assert.match(JSON.stringify(data.get_policy_information),/refund-policy/);
        assert.match(JSON.stringify(data.get_help),/\/help/);
        assert.match(JSON.stringify(data.get_pricing),/Free Beta/);
        assert.match(JSON.stringify(data.list_tools),/merge-pdf/);
        assert.match(JSON.stringify(data.get_tool_details),/Merge PDF/);
        console.log('Native WebMCP',browser.version(),'executed',JSON.stringify(Object.keys(data)));
      }
      await page.goto(origin+'/pricing');
      await page.getByRole('heading',{name:'Editgoo Free Beta'}).waitFor();
      await page.getByText('$0',{exact:true}).waitFor();
      assert.equal(await page.getByRole('radio').count(),0);
      await page.screenshot({path:artifacts+'/pricing-'+label+'.png',fullPage:true});
      await page.goto(origin+'/refund-policy');
      await page.getByRole('heading',{name:'Refund Policy',exact:true}).waitFor();
      assert.deepEqual(errors,[]);
    }finally{await context.close()}
  }
}finally{await browser.close()}
assert.deepEqual(cacheHeaderFailures,[],'Negotiated responses must include Accept in Vary.');
