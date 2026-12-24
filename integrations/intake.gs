// Private standalone Google Apps Script. Never put credentials in this source.
// Configure APP_KEY in Script Properties for a scoped Dropbox App Folder app.
function props(){return PropertiesService.getScriptProperties()}
function beginSetup(){
  const key=props().getProperty('APP_KEY');
  if(!key)throw Error('Set APP_KEY first');
  const verifier=Utilities.getUuid()+Utilities.getUuid();
  props().setProperty('VERIFIER',verifier);
  const challenge=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,verifier)).replace(/=+$/,'');
  console.log('https://www.dropbox.com/oauth2/authorize?response_type=code&token_access_type=offline&scope=files.content.write&client_id='+encodeURIComponent(key)+'&code_challenge_method=S256&code_challenge='+challenge);
}
function token(params){
  const res=UrlFetchApp.fetch('https://api.dropboxapi.com/oauth2/token',{method:'post',payload:{client_id:props().getProperty('APP_KEY'),...params},muteHttpExceptions:true});
  if(res.getResponseCode()!==200)throw Error('Dropbox authorization failed');
  return JSON.parse(res.getContentText());
}
function finishSetup(){
  const p=props();
  const auth=token({grant_type:'authorization_code',code_verifier:p.getProperty('VERIFIER'),code:p.getProperty('CODE')});
  if(!auth.refresh_token)throw Error('Offline access required');
  p.setProperty('REFRESH',auth.refresh_token);
  p.deleteProperty('CODE');p.deleteProperty('VERIFIER');
  if(!p.getProperty('INVITE'))p.setProperty('INVITE',Utilities.getUuid());
}
function out(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
function slug(s){
  return s.normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu,' ').trim().replace(/\s+/g,' ').slice(0,50)||'Untitled';
}
function validate(d){
  return d.permission===true && [d.artist,d.track,d.contact].every((s,i)=>typeof s==='string'&&s.trim()&&s.length<=[80,100,140][i]&&!/[\x00-\x1f]/.test(s)) &&
    typeof d.drop==='string'&&/^\d{1,3}:[0-5]\d$/.test(d.drop)&&Array.isArray(d.files)&&[1,2].includes(d.files.length)&&
    d.files.every((f,i)=>typeof f.ext==='string'&&(i?/^(jpg|jpeg|webp|png)$/:/^(wav|mp3|flac)$/).test(f.ext)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=(i?15000000:145000000));
}
function reserve(){
  const lock=LockService.getScriptLock();
  lock.waitLock(5000);
  try{
    const p=props(),hour=String(Math.floor(Date.now()/3600000));
    const count=p.getProperty('HOUR')===hour?Number(p.getProperty('COUNT')):0;
    if(count>=10)throw Error('Busy');
    p.setProperties({HOUR:hour,COUNT:String(count+1)});
  }finally{lock.releaseLock()}
}
function doPost(e){
  try{
    if(!e.postData||e.postData.contents.length>3000)return out({});
    const d=JSON.parse(e.postData.contents);
    if(!d.invite||d.invite!==props().getProperty('INVITE')||!validate(d))return out({});
    reserve();
    const auth=token({grant_type:'refresh_token',refresh_token:props().getProperty('REFRESH')});
    const id=Utilities.getUuid().slice(0,13);
    const now=new Date().toISOString();
    const path='/DropDex Songs/'+slug(d.artist)+'/'+slug(d.track)+' - '+now.slice(0,10)+' - '+id;
    function api(method,params,body){
      const headers={Authorization:'Bearer '+auth.access_token};
      if(body)headers['Dropbox-API-Arg']=JSON.stringify(params).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
      const res=UrlFetchApp.fetch('https://'+(body?'content':'api')+'.dropboxapi.com/2/files/'+method,{
        method:'post',headers,contentType:body?'application/octet-stream':'application/json',
        payload:body||JSON.stringify(params),muteHttpExceptions:true});
      if(res.getResponseCode()!==200)throw Error('Dropbox request failed');
      return JSON.parse(res.getContentText());
    }
    const names=d.files.map((f,i)=>(i?'artwork':'track')+'.'+f.ext);
    const links=names.map(name=>api('get_temporary_upload_link',{commit_info:{path:path+'/'+name,mode:'add',autorename:false},duration:3600}).link);
    api('upload',{path:path+'/submission.json',mode:'add'},JSON.stringify({id,received:now,artist:d.artist,track:d.track,contact:d.contact,drop:d.drop,files:names,permission:'Private storage, analysis and card preview only. Ask before publishing.'},null,2));
    return out({id,links});
  }catch(err){return out({})}
}
