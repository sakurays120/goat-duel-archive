import assert from 'node:assert/strict';
import {createGoatMobileRelay} from './support/goat_mobile_relay.mjs';
const site='https://phone.example';
const relay=createGoatMobileRelay({site,upstream:'https://test-123.tunnl.gg'});
assert.throws(()=>createGoatMobileRelay({site,upstream:'https://other.example'}));
let seen;
const original=globalThis.fetch;
try {
  globalThis.fetch=async(u,o)=>{seen={u,o};return Response.json({ok:true})};
  const response=await relay.fetch(new Request(site+'/api/resources/version',{headers:{Authorization:'secret',Cookie:'secret','OAI-Sites-Authorization':'secret','X-Forwarded-For':'198.51.100.1'}}),{});
  assert.equal(response.status,200);
  for(const k of['Authorization','Cookie','OAI-Sites-Authorization','X-Forwarded-For'])assert.equal(seen.o.headers.has(k),false);
  assert.equal(seen.o.redirect,'manual');assert.equal(seen.o.headers.get('Origin'),site);
  for(const path of ['/neos','/api/resources/version?target=https://other.example'])
    assert.ok((await relay.fetch(new Request(site+path),{})).status>=400);
  assert.equal((await relay.fetch(new Request(site+'/neos',{headers:{Origin:'https://other.example',Upgrade:'websocket'}}),{})).status,403);
  assert.equal((await relay.fetch(new Request(site+'/api/resources/version',{method:'POST'}),{})).status,400);
  assert.equal((await relay.fetch(new Request(site+'/'),{ASSETS:{fetch:()=>new Response('asset')}})).status,200);
  globalThis.fetch=async()=>new Response('',{status:307,headers:{Location:'https://other.example'}});
  assert.equal((await relay.fetch(new Request(site+'/api/resources/version'),{})).status,502);
  globalThis.fetch=async()=>{throw Error('unavailable')};
  assert.equal((await relay.fetch(new Request(site+'/api/resources/version'),{})).status,502);
  console.log('PASS mobile relay: fixed TLS upstream, no visitor credential forwarding, no redirects, exact WS origin, query/method rejection and unavailable-service response');
}finally{globalThis.fetch=original;}
