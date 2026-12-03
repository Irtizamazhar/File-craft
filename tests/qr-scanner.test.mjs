import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../lib/new-tools/qr-code-scanner.ts',import.meta.url),'utf8');
const compiled=ts.transpile(source,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext});
const {frameRegion,parseQrPayload,paymentChecksum}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));

test('maps a square overlay through a centered cover crop and retains a border',()=>{
  assert.deepEqual(frameRegion(1920,1080,{x:10,y:20,width:300,height:400},{x:60,y:120,width:200,height:200}),{x:625,y:205,width:670,height:670});
});
test('checks the payment CRC and preserves explicit leading zeros',()=>{
  assert.equal(paymentChecksum('123456789'),'29B1');
  const payload='00020153035865406010.005802PK5912TEST SHOP QA6004TEST6208050400076304';
  const parsed=parseQrPayload(payload+paymentChecksum(payload));
  assert.equal(parsed.kind,'payment');
  assert.ok(parsed.fields.some(([key,value])=>key==='Reference'&&value==='0007'));
  assert.ok(parsed.fields.some(([key,value])=>key==='Amount'&&value==='010.00'));
  assert.deepEqual(parseQrPayload(payload+'ZZZZ').fields,[]);
  assert.match(parseQrPayload(payload+'ZZZZ').paymentStatus,/could not be verified/);
});
test('unsafe link text and credentialed links do not get a navigation action',()=>{
  for(const text of ['javascript:alert(1)','data:text/html,hi','https://trusted.invalid@other.invalid/'])assert.equal(parseQrPayload(text).url,undefined);
  assert.equal(parseQrPayload('https://example.invalid/test').url,'https://example.invalid/test');
});
