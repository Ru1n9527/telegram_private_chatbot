import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('worker.js',import.meta.url),'utf8');
const {default:worker,handlePrivateMessage}=await import('data:text/javascript;base64,'+Buffer.from(src+`\nexport {handlePrivateMessage}; forwardToTopic=async msg=>globalThis.sent.push(msg.message_id);`).toString('base64'));
const db=new Map(),jobs=[];globalThis.sent=[];
const env={TOPIC_MAP:{get:async(k,o)=>o?.type==='json'?JSON.parse(db.get(k)??'null'):db.get(k),put:async(k,v)=>db.set(k,v),delete:async k=>db.delete(k)},SUPERGROUP_ID:'-1001',BOT_TOKEN:'mock',WEBHOOK_SECRET:'mock',TURNSTILE_SITE_KEY:'test-site-key',TURNSTILE_SECRET_KEY:'mock-private'};
let url,result;
globalThis.fetch=async(u,{body})=>{
 if(u==='https://challenges.cloudflare.com/turnstile/v0/siteverify') {assert.equal(body.get('secret'),'mock-private');return Response.json(result);}
 const button=JSON.parse(body).reply_markup?.inline_keyboard[0][0];if(button){assert(button.web_app?.url);url=button.web_app.url;}
 return Response.json({ok:true});
};
const ctx={waitUntil:t=>jobs.push(t)};
const send=(uid,id)=>handlePrivateMessage({message_id:id,chat:{id:uid,type:'private'},from:{id:uid},text:'hello'},env,ctx);
const visit=(u,post=false)=>worker.fetch(new Request(u,post?{method:'POST',body:new URLSearchParams({'cf-turnstile-response':'mock-response'})}:{}),env,ctx);
db.set('verified:1','1');db.set('user:1','{"thread_id":12}');await send(1,20);await send(1,21);const first=url;
const state=JSON.parse(db.get('ts:v2:1'));
const html=await visit(first);
const page=await html.text();assert(page.includes(state.binding));assert(!page.includes(env.TURNSTILE_SECRET_KEY));
assert.equal((await visit(first.replace('tgbot.ruin.ccwu.cc','example.org'))).status,404);
const good={success:true,hostname:'tgbot.ruin.ccwu.cc',action:'tg_private',cdata:state.binding};
for(const bad of [{success:false},{hostname:'other'},{action:'other'},{cdata:'other'}]){
 result={...good,...bad};assert.equal((await visit(first,true)).status,403);assert.equal(db.get('verified:1'),'1');assert.deepEqual(sent,[]);
}
result=good;await send(2,22);assert.equal((await visit(url,true)).status,403);
db.set('banned:1','1');assert.equal((await visit(first,true)).status,410);db.delete('banned:1');
const done = await worker.fetch(new Request(first,{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({'cf-turnstile-response':'mock-response'})}),env,ctx);
assert.deepEqual(await done.json(),{verified:true});await Promise.all(jobs);assert.deepEqual(sent,[20,21]);assert.equal(db.get('verified:1'),'turnstile:v2');assert.equal((await visit(first,true)).status,410);
db.set('ts:v2:2',JSON.stringify({...JSON.parse(db.get('ts:v2:2')),expires:0}));assert.equal((await visit(url)).status,410);
db.set('user:3','{"thread_id":42}');await send(3,19);assert(db.has('ts:v2:3'));assert.deepEqual(sent,[20,21]);db.set('verified:3','trusted');db.delete('ts:v2:3');await send(3,23);assert.deepEqual(sent,[20,21,23]);db.set('force_verify:3','1');await send(3,24);assert(db.has('ts:v2:3'));assert.deepEqual(sent,[20,21,23]);
assert.equal((await visit('https://tgbot.ruin.ccwu.cc/',true)).status,403);
env.TURNSTILE_SECRET_KEY='';await send(4,25);assert(!db.has('ts:v2:4'));assert(!db.has('verified:4'));console.log('PASS: Turnstile migration and verification');
import {runInNewContext} from 'node:vm';
const [,nonce,script]=page.match(/<script nonce="(\w+)">([^]*?)<\/script>/);
assert(html.headers.get('content-security-policy').includes(`'nonce-${nonce}'`));
for(const mode of ['success','rejected','offline','browser','missing']) {
 const button={},note={},form={querySelector:()=>button};let closed=0,calls=0;
 runInNewContext(script,{
  document:{addEventListener:(_,cb)=>cb(),querySelector:s=>s==='form'?form:note},
  window:mode==='browser'?{}:{Telegram:{WebApp:{platform:'android',ready(){},close(){closed++}}}},
  location:{pathname:'/verify/test'},URLSearchParams,AbortController,setTimeout,clearTimeout,
  FormData:class {constructor(){return mode==='missing'?[]:[['cf-turnstile-response','mock']]}},
  fetch:async()=>{calls++;if(mode==='offline')throw Error();return Response.json({verified:mode!=='rejected'})}
 });
 const click=()=>form.onsubmit({preventDefault(){}});
 await Promise.all([click(),click()]);
 assert.equal(calls,mode==='missing'?0:1);assert.equal(closed,mode==='success'?1:0);
 assert.equal(!!form.hidden,['success','browser'].includes(mode));
}
console.log('PASS: Mini App close, fallback, errors, double submit');

db.set('verified:9','turnstile:v1');db.set('user:9','{"thread_id":99}');
const oldId='a'.repeat(32);
db.set('ts-link:'+oldId,'9');db.set('ts:9',JSON.stringify({...state,id:oldId,from:{id:9}}));
env.TURNSTILE_SECRET_KEY='mock-private';
assert.equal((await visit('https://tgbot.ruin.ccwu.cc/verify/'+oldId)).status,410);
await send(9,88);assert(db.has('ts:v2:9'));assert(!sent.includes(88));
assert.equal(db.get('user:9'),'{"thread_id":99}');
await send(1,89);assert(sent.includes(89));
console.log('PASS: v1 reset, old links rejected, topic retained, v2 reuse');
