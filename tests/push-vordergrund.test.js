// KCSC-PUSH-VORDERGRUND: Antippen einer Meldung holt die App in den Vordergrund.
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import vm from'node:vm';

function ladeSw({clients=[],focusWirft=false,quittungDauer=0}={}){
  const handler={},log=[];
  const mkClient=c=>({...c,focus:async()=>{log.push('focus:'+c.url);if(focusWirft)throw new Error('InvalidAccessError');return c}});
  const self={registration:{scope:'https://example.test/kc/'},addEventListener:(t,f)=>handler[t]=f,
    clients:{matchAll:async()=>clients.map(mkClient),openWindow:async u=>{log.push('open:'+u);return{}}}};
  const fetch=async()=>{log.push('quittung-start');await new Promise(r=>setTimeout(r,quittungDauer));log.push('quittung-ende')};
  vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,fetch,caches:{},URL,JSON,Promise,setTimeout});
  async function tippen(requestId='r1'){let p;handler.notificationclick({notification:{close(){},data:{requestId}},waitUntil:x=>p=x});await p}
  return{tippen,log};
}

test('focus kommt vor dem Ende der Netz-Quittung',async()=>{
  const sw=ladeSw({clients:[{url:'https://example.test/kc/',visibilityState:'hidden'}],quittungDauer:30});
  await sw.tippen();
  assert.ok(sw.log.indexOf('focus:https://example.test/kc/')<sw.log.indexOf('quittung-ende'),sw.log.join());
});

test('scheitert focus, wird ein neues Fenster geoeffnet',async()=>{
  const sw=ladeSw({clients:[{url:'https://example.test/kc/'}],focusWirft:true});
  await sw.tippen();
  assert.ok(sw.log.includes('open:https://example.test/kc/'),sw.log.join());
});

test('ohne offenes App-Fenster wird geoeffnet, fremde Fenster werden nicht fokussiert',async()=>{
  const sw=ladeSw({clients:[{url:'https://anderes.test/'}]});
  await sw.tippen();
  assert.deepEqual(sw.log.filter(x=>!x.startsWith('quittung')),['open:https://example.test/kc/']);
});

test('sichtbares App-Fenster wird bevorzugt',async()=>{
  const sw=ladeSw({clients:[{url:'https://example.test/kc/a',visibilityState:'hidden'},{url:'https://example.test/kc/b',visibilityState:'visible'}]});
  await sw.tippen();
  assert.ok(sw.log.includes('focus:https://example.test/kc/b'),sw.log.join());
});
