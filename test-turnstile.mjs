import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('worker.js',import.meta.url),'utf8');
const {default:worker,handlePrivateMessage}=await import('data:text/javascript;base64,'+Buffer.from(src+`\nexport {handlePrivateMessage}; forwardToTopic=async msg=>globalThis.sent.push(msg.message_id);`).toString('base64'));
const db=new Map(),jobs=[];globalThis.sent=[];
const env={TOPIC_MAP:{get:async(k,o)=>o?.type==='json'?JSON.parse(db.get(k)??'null'):db.get(k),put:async(k,v)=>db.set(k,v),delete:async k=>db.delete(k)},SUPERGROUP_ID:'-1001',BOT_TOKEN:'mock',WEBHOOK_SECRET:'mock',TURNSTILE_SITE_KEY:'test-site-key',TURNSTILE_SECRET_KEY:'mock-private'};
let url,result;
globalThis.fetch=async(u,{body})=>{
 if(u==='https://challenges.cloudflare.com/turnstile/v0/siteverify') {assert.equal(body.get('secret'),'mock-private');return Response.json(result);}
 const button=JSON.parse(body).reply_markup?.inline_keyboard[0][0];if(button)url=button.url;
 return Response.json({ok:true});
};
const ctx={waitUntil:t=>jobs.push(t)};
const send=(uid,id)=>handlePrivateMessage({message_id:id,chat:{id:uid,type:'private'},from:{id:uid},text:'hello'},env,ctx);
const visit=(u,post=false)=>worker.fetch(new Request(u,post?{method:'POST',body:new URLSearchParams({'cf-turnstile-response':'mock-response'})}:{}),env,ctx);
db.set('verified:1','1');db.set('user:1','{"thread_id":12}');await send(1,20);await send(1,21);const first=url;
const state=JSON.parse(db.get('ts:1'));
const page=await (await visit(first)).text();assert(page.includes(state.binding));assert(!page.includes(env.TURNSTILE_SECRET_KEY));
assert.equal((await visit(first.replace('tgbot.ruin.ccwu.cc','example.org'))).status,404);
const good={success:true,hostname:'tgbot.ruin.ccwu.cc',action:'tg_private',cdata:state.binding};
for(const bad of [{success:false},{hostname:'other'},{action:'other'},{cdata:'other'}]){
 result={...good,...bad};assert.equal((await visit(first,true)).status,403);assert.equal(db.get('verified:1'),'1');assert.deepEqual(sent,[]);
}
result=good;await send(2,22);assert.equal((await visit(url,true)).status,403);
db.set('banned:1','1');assert.equal((await visit(first,true)).status,410);db.delete('banned:1');
assert.equal((await visit(first,true)).status,200);await Promise.all(jobs);assert.deepEqual(sent,[20,21]);assert.equal(db.get('verified:1'),'turnstile:v1');assert.equal((await visit(first,true)).status,410);
db.set('ts:2',JSON.stringify({...JSON.parse(db.get('ts:2')),expires:0}));assert.equal((await visit(url)).status,410);
db.set('user:3','{"thread_id":42}');await send(3,19);assert(db.has('ts:3'));assert.deepEqual(sent,[20,21]);db.set('verified:3','trusted');db.delete('ts:3');await send(3,23);assert.deepEqual(sent,[20,21,23]);db.set('force_verify:3','1');await send(3,24);assert(db.has('ts:3'));assert.deepEqual(sent,[20,21,23]);
assert.equal((await visit('https://tgbot.ruin.ccwu.cc/',true)).status,403);
env.TURNSTILE_SECRET_KEY='';await send(4,25);assert(!db.has('ts:4'));assert(!db.has('verified:4'));console.log('PASS: Turnstile migration and verification');
