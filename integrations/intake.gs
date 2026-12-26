// Private standalone Google Apps Script. Never put credentials in this source.
// Configure APP_KEY in Script Properties for a scoped Dropbox App Folder app.
function props(){return PropertiesService.getScriptProperties()}
function beginSetup(){
  const key=props().getProperty('APP_KEY');
  if(!key)throw Error('Set APP_KEY first');
  const verifier=Utilities.getUuid()+Utilities.getUuid();
  props().setProperty('VERIFIER',verifier);
  const challenge=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,verifier)).replace(/=+$/,'');
  console.log('https://www.dropbox.com/oauth2/authorize?response_type=code&token_access_type=offline&scope=files.content.write%20files.metadata.read&client_id='+encodeURIComponent(key)+'&code_challenge_method=S256&code_challenge='+challenge);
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
function submissionNames_(d){
  const clean=s=>s.normalize('NFKC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'')||'Untitled';
  const artist=clean(d.artist).replace(/ - /g,'-');
  const title=clean(d.track.replace(/\s*\(Original Mix\)\s*$/i,''));
  let stem=artist+' - '+title;
  // Leave room for extensions on filesystems with a 255-byte component limit.
  while(encodeURIComponent(stem).replace(/%../g,'x').length>245) stem=Array.from(stem).slice(0,-1).join('');
  return d.files.map(f=>stem.trim()+'.'+f.ext);
}
function validate(d){
  return d.permission===true && ['custom','collab'].includes(d.project) &&
    d.reviewed===d.project+'-draft-v1' && ['fingerprint','both'].includes(d.style) &&
    typeof d.email==='string' && /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(d.email) &&
    typeof d.instagram==='string' && /^[a-zA-Z0-9._]{0,30}$/.test(d.instagram) &&
    [d.artist,d.track,d.email].every((s,i)=>typeof s==='string'&&s.trim()&&s.length<=[80,100,254][i]&&!/[\x00-\x1f]/.test(s)) &&
    typeof d.drop==='string'&&/^\d{1,3}:[0-5]\d$/.test(d.drop)&&Array.isArray(d.files)&&[1,2].includes(d.files.length)&&
    d.files.length===(d.style==='both'?2:1) && d.artworkAddonAccepted===(d.style==='both') &&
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
    const intake={email:d.email,instagram:d.instagram,project:d.project,style:d.style,artworkAddonUsd:d.style==='both'?20:0,reviewed:d.reviewed,reviewedAt:now};
    const names=submissionNames_(d);
    const links=names.map(name=>api('get_temporary_upload_link',{commit_info:{path:path+'/'+name,mode:'add',autorename:false},duration:3600}).link);
    api('upload',{path:path+'/submission.json',mode:'add'},JSON.stringify({id,received:now,artist:d.artist,track:d.track,...intake,drop:d.drop,files:names,permission:'Private storage, analysis and card preview only. Ask before publishing.'},null,2));
    // Do not notify on link creation. Only the server can mark a project complete.
    props().setProperty('intake_'+id,JSON.stringify({id,path,now,names,sizes:d.files.map(f=>f.size),
      artist:d.artist,track:d.track,...intake,drop:d.drop}));
    return out({id,links});
  }catch(err){return out({})}
}

const collabsSource='42c3ab44-4bdc-8154-ad43-000ba6f5b550';
function dbMetadata_(access,path){
  const r=UrlFetchApp.fetch('https://api.dropboxapi.com/2/files/get_metadata',{
    method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+access},
    payload:JSON.stringify({path}),muteHttpExceptions:true});
  if(r.getResponseCode()===409 && JSON.parse(r.getContentText()).error_summary.startsWith('path/not_found'))return null;
  if(r.getResponseCode()!==200)throw Error('Dropbox metadata '+r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function notion_(route,data){
  const key=props().getProperty('NOTION_TOKEN');
  if(!key)throw Error('Configure Notion first');
  const r=UrlFetchApp.fetch('https://api.notion.com/v1/'+route,{method:'post',
    headers:{Authorization:'Bearer '+key,'Notion-Version':'2025-09-03'},
    contentType:'application/json',payload:JSON.stringify(data),muteHttpExceptions:true});
  if(r.getResponseCode()>=300)throw Error('Notion '+r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function findProject_(link){
  return notion_('data_sources/'+collabsSource+'/query',{page_size:1,filter:{property:'Asset link',url:{equals:link}}}).results[0];
}
function project_(j,link){
  const existing=findProject_(link);
  if(existing)return existing.url;
  const rich=content=>[{type:'text',text:{content}}];
  const details=['Submission '+j.id+' · '+j.now,...intakeLines_(j),'Drop time • '+j.drop,
    'Files • '+j.names.join(', '),'Private preview approved. Obtain separate permission before public use.'];
  return notion_('pages',{parent:{type:'data_source_id',data_source_id:collabsSource},properties:{
    Project:{title:rich(j.artist+' — '+j.track)},Producer:{rich_text:rich(j.artist)},Track:{rich_text:rich(j.track)},
    Stage:{select:{name:'In progress'}},'Usage permission':{select:{name:'Pending'}},
    'Asset link':{url:link},'Next step':{rich_text:rich('Review the drop at '+j.drop+' and send a private preview.')}
  },children:details.map(s=>({object:'block',type:'paragraph',paragraph:{rich_text:rich(s)}}))}).url;
}
function intakeLines_(j){
  if(!j.email)return ['Contact • '+j.contact];
  return ['Email • '+j.email,...(j.instagram?['Instagram • @'+j.instagram]:[]),
    j.artworkAddonUsd===20?'Frequency Fingerprint + Artwork Edition • $20 USD add-on, payment separate':
      j.artworkAddonUsd===0?'Frequency Fingerprint only':'Preview • '+j.style,'Draft reviewed only • '+j.reviewed+' · '+j.reviewedAt];
}
function processIntake(){
  const lock=LockService.getUserLock();
  if(!lock.tryLock(1000))return;
  try{
    const p=props(),keys=p.getKeys().filter(k=>k.startsWith('intake_'));
    if(!keys.length)return;
    let access,failed=0;
    for(const k of keys){
      try{
        const j=JSON.parse(p.getProperty(k));
        if(!j.complete){
          if(!access)access=token({grant_type:'refresh_token',refresh_token:p.getProperty('REFRESH')}).access_token;
          const done=j.names.every((n,i)=>dbMetadata_(access,j.path+'/'+n)?.size===j.sizes[i]);
          if(!done){
            if(Date.now()-Date.parse(j.now)>2*3600000)p.deleteProperty(k);
            continue;
          }
          j.complete=true;p.setProperty(k,JSON.stringify(j));
        }
        const link='https://www.dropbox.com/home/Apps/DD%20Labs%20Producer%20Intake'+j.path.split('/').map(encodeURIComponent).join('/');
        if(!j.page){
          try{j.page=project_(j,link);p.setProperty(k,JSON.stringify(j))}
          catch(err){console.warn('Notion sync pending '+j.id);failed++}
        }
        if(!j.sent){
          const body=[j.artist+' — '+j.track,...intakeLines_(j),'Drop time • '+j.drop,'Reference • '+j.id,'',
            'Dropbox',link,'',j.page?'Producer Collabs':'Notion sync pending',j.page||'',
            '','Private preview only. Ask before sharing publicly.'].join('\n');
          MailApp.sendEmail('archivist@dropdexlabs.com','DropDex submission • '+j.id,body);
          j.sent=true;p.setProperty(k,JSON.stringify(j));
        }
        if(j.page&&j.sent)p.deleteProperty(k);
      }catch(err){console.warn('Retry needed for '+k);failed++}
    }
    if(failed)throw Error('Some submissions need a retry. Check the integration settings if this continues.');
  }finally{lock.releaseLock()}
}
function checkDropboxAccess(){
  const access=token({grant_type:'refresh_token',refresh_token:props().getProperty('REFRESH')}).access_token;
  if(!dbMetadata_(access,'/DropDex Songs'))throw Error('Intake folder missing');
  console.log('Dropbox metadata available');
}
function enableIntake(){
  checkDropboxAccess();
  findProject_('https://www.dropbox.com/home/Apps/DD%20Labs%20Producer%20Intake');
  if(!MailApp.getRemainingDailyQuota())throw Error('No email quota');
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='processIntake'))
    ScriptApp.newTrigger('processIntake').timeBased().everyMinutes(5).create();
  console.log('Producer Collabs and alerts enabled');
}
