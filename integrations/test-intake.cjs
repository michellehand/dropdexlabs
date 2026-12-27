const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const p={INVITE:'x'.repeat(32)}, requests=[];
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>p[k],setProperty:(k,v)=>p[k]=v,setProperties:o=>Object.assign(p,o)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>require('node:crypto').randomUUID()},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  UrlFetchApp:{fetch:(url,opts)=>{requests.push({url,opts});return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({access_token:'mock',link:'https://content.dropboxapi.com/mock'})}}}};
vm.runInNewContext(fs.readFileSync(__dirname+'/intake.gs','utf8'),ctx);
const d={artist:'Test/..',track:'Song',drop:'01:23',email:'test@example.com',instagram:'',style:'fingerprint',artworkAddonAccepted:false,permission:true,files:[{ext:'wav',size:120000000}]};
const submit=o=>ctx.doPost({postData:{contents:JSON.stringify(o)}});
assert(ctx.validate(d));
const pair={...d,files:[...d.files,{ext:'jpg',size:12456}]};
assert(!ctx.validate(pair));
assert(!ctx.validate({...pair,style:'both'}));
assert(!ctx.validate({...pair,style:'artwork',artworkAddonAccepted:true}));
assert(ctx.validate({...pair,style:'both',artworkAddonAccepted:true}));
for(const bad of [{email:''},{email:'bad'},{email:'me@invalid'},{instagram:'bad handle'},{project:'collab'},{project:'custom'},{style:'both'},{style:'artwork'}])assert(!ctx.validate({...d,...bad}));
assert(ctx.validate({...d,instagram:'test'}));
assert(!ctx.validate({...d,drop:'0:60'}));assert(!ctx.validate({...d,permission:false}));assert(!ctx.slug('../test/').includes('/'));
assert(!submit(d).id);assert.equal(requests.length,0);
const data={...d,addArtwork:true,instagram:'@test',song:{name:'track.wav',size:120000000},art:{name:'cover.jpg',size:12456}};
const output={classList:{toggle(){}}},fields={disabled:true,hidden:true},form={elements:{art:{parentElement:{}},addArtwork:{checked:true},namedItem:()=>({parentElement:{}})},addEventListener(){},querySelector:s=>s==='output'?output:fields,reset(){}},files=[];
const controls={'#access':{},'#recover':{},'#inviteCode':{addEventListener(){}},'#unlock':{}};
let changed;
const ui={window:{addEventListener:(name,fn)=>changed=fn},location:{hash:''},URL,document:{querySelector:s=>controls[s]|| (s==='output'?output:form)},FormData:class{get(k){return data[k]}has(k){return !!data[k]}},fetch:async (url,req)=>{
 if(url==='mock')return {json:()=>submit(JSON.parse(req.body))};
 files.push(req.body.name);return {ok:true}
}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../submit/intake.js','utf8').replace(/endpoint = '[^']*'/,"endpoint = 'mock'"),ui);
assert(fields.disabled && !controls['#recover'].hidden);
controls['#inviteCode'].value='https://dropdexlabs.com/submit/';
controls['#unlock'].onclick();
assert(fields.disabled);
if(process.env.TEST_PASTE) {
  controls['#inviteCode'].value='https://dropdexlabs.com/submit/#'+p.INVITE;
  controls['#unlock'].onclick();
  assert.equal(controls['#inviteCode'].value,'');
} else {
  ui.location.hash='#'+p.INVITE;
  changed();
}
assert(!fields.disabled && !fields.hidden);
(async()=>{
 await form.onsubmit({preventDefault(){}});
 assert.match(output.textContent,/Drop received/);
 assert.deepEqual(files,['cover.jpg','track.wav']);
 const path=JSON.parse(requests[1].opts.payload).commit_info.path;
 assert.match(path,/^\/DropDex Songs\/Test\/Song - .*\/Test_ - Song.wav$/);
 const metadata=JSON.parse(requests[3].opts.payload);
 assert.deepEqual(metadata.files,['Test_ - Song.wav','Test_ - Song.jpg']);
 assert.deepEqual(Array.from(ctx.submissionNames_({...pair,artist:'POINDXTR, Dreamzz',track:'Atomic (Original Mix)'})),['POINDXTR, Dreamzz - Atomic.wav','POINDXTR, Dreamzz - Atomic.jpg']);
 assert.equal(ctx.submissionNames_({...d,artist:'Artist',track:'Song (VIP Remix)'})[0],'Artist - Song (VIP Remix).wav');
 assert.equal(metadata.drop,'01:23');
 assert.equal(metadata.email,d.email);
 assert.equal(metadata.instagram,'test');
 assert.equal(metadata.project,'custom');
 assert(!('reviewed' in metadata));
 assert.equal(metadata.style,'both');
 assert.equal(metadata.artworkAddonUsd,20);
 assert.match(ctx.intakeLines_(metadata).join(' '),/\$20 USD/);
 assert.deepEqual(ctx.intakeLines_(metadata),ctx.intakeLines_(JSON.parse(p['intake_'+output.textContent.split('reference is ')[1].split('.')[0]])));
 assert.notEqual(submit({...d,invite:p.INVITE}).id,output.textContent.split('reference is ')[1].split('.')[0]);
 fields.disabled=false; fields.hidden=false; data.addArtwork=false;data.art=null;form.elements.addArtwork.checked=false;ui.syncFields();
 assert.equal(form.elements.art.disabled,true);
 await form.onsubmit({preventDefault(){}});
 assert.deepEqual(files,['cover.jpg','track.wav','track.wav']);
 const basic=JSON.parse(requests.at(-1).opts.payload);
 assert.equal(basic.artworkAddonUsd,0);
 assert.equal(basic.style,'fingerprint');
 console.log('Mock upload, routing, repeat submission, invitation and validation tests passed')
})();
