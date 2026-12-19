import worker from '../worker/index.js'
import assert from 'node:assert/strict'
const get=(path,env)=>worker.fetch(new Request('https://example.org'+path),env)
assert.equal((await get('/health',{})).status,503)
assert.equal((await get('/health',{DB:{prepare:()=>({first:async()=>({connected:1})})}})).status,200)
for(const path of ['/','/sw.js','/manifest.webmanifest','/icon192.png',...Array.from((await (await get('/')).text()).matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1])])assert.equal((await get(path)).status,200)
