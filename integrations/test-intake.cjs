const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const p={INVITE:'x'.repeat(32)}, requests=[];
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>p[k],setProperty:(k,v)=>p[k]=v,setProperties:o=>Object.assign(p,o)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>require('node:crypto').randomUUID()},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  UrlFetchApp:{fetch:(url,opts)=>{requests.push({url,opts});return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({access_token:'mock',link:'https://content.dropboxapi.com/mock'})}}}};
vm.runInNewContext(fs.readFileSync(__dirname+'/intake.gs','utf8'),ctx);
const d={artist:'Test/..',track:'Song',drop:'01:23',contact:'@test',permission:true,files:[{ext:'wav',size:120000000}]};
const submit=o=>ctx.doPost({postData:{contents:JSON.stringify(o)}});
assert(ctx.validate(d));assert(!ctx.validate({...d,drop:'0:60'}));assert(!ctx.validate({...d,permission:false}));assert(!ctx.slug('../test/').includes('/'));
assert(!submit(d).id);assert.equal(requests.length,0);
const data={...d,song:{name:'track.wav',size:120000000},art:{name:'cover.jpg',size:12456}};
const output={classList:{toggle(){}}},fields={},form={querySelector:s=>s==='output'?output:fields,reset(){}},files=[];
const ui={location:{hash:'#'+p.INVITE},URL,document:{querySelector:s=>s==='output'?output:form},FormData:class{get(k){return data[k]}has(k){return !!data[k]}},fetch:async (url,req)=>{
 if(url==='mock')return {json:()=>submit(JSON.parse(req.body))};
 files.push(req.body.name);return {ok:true}
}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../submit/intake.js','utf8').replace(/endpoint = '[^']*'/,"endpoint = 'mock'"),ui);
(async()=>{
 await form.onsubmit({preventDefault(){}});
 assert.match(output.textContent,/Drop received/);
 assert.deepEqual(files,['cover.jpg','track.wav']);
 const path=JSON.parse(requests[1].opts.payload).commit_info.path;
 assert.match(path,/^\/DropDex Songs\/Test\/Song - .*\/track.wav$/);
 assert.equal(JSON.parse(requests[3].opts.payload).drop,'01:23');
 assert.notEqual(submit({...d,invite:p.INVITE}).id,output.textContent.split('reference is ')[1].split('.')[0]);
 console.log('Mock upload, routing, repeat submission, invitation and validation tests passed')
})();
