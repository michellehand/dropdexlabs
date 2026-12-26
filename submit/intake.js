'use strict';
const endpoint = 'https://script.google.com/macros/s/AKfycbwaRW4fGPJlFlzNLhSpuIuxYNSaBs9HLxw59lQ16iylZYCGKeC7X5D1i_PGZPt4yghB/exec';
const form = document.querySelector('#intake');
const fields = form.querySelector('fieldset');
const statusBox = form.querySelector('output');
const invite = location.hash.slice(1);
function message(text, error=false) {
  statusBox.classList.toggle('error',error);
  statusBox.textContent=text;
}
if(endpoint && invite.length >= 24) {
  fields.disabled=false;
  message('');
} else message('Open the full invitation link from DropDex to upload.',true);

function syncFields(){
  const inputs=form.elements;
  for(const kind of ['collab','custom']){
    const box=inputs.namedItem(kind), active=inputs.project.value===kind;
    box.disabled=!active;
    box.required=active;
    box.parentElement.hidden=!active;
    if(!active) box.checked=false;
  }
  inputs.art.required=inputs.namedItem('style').value!=='fingerprint';
  document.querySelector('#artHint').textContent=(inputs.art.required?'· required':'· optional')+' · JPG, PNG or WEBP, up to 15 MB';
}
form.addEventListener('change',syncFields);
syncFields();

form.onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(form);
  const song=data.get('song'), art=data.get('art');
  const files=art.name?[song,art]:[song];
  const info=Object.fromEntries(['artist','track','email','project','style','drop'].map(k=>[k,data.get(k).trim()]));
  if(Object.values(info).some(v=>!v)) return message('Please complete the required fields.',true);
  info.instagram=data.get('instagram').trim().replace(/^@/,'');
  info.reviewed=data.has(info.project)?info.project+'-draft-v1':'';
  if(!info.reviewed||!data.has('permission')) return message('Review the project draft and confirm preview permission.',true);
  if(info.style!=='fingerprint'&&!art.name) return message('Upload artwork for this preview style.',true);
  if(!/\.(wav|mp3|flac)$/i.test(song.name)||!song.size||song.size>145000000)
    return message('Choose a WAV, MP3 or FLAC file up to 145 MB.',true);
  if(art.name&&(!/\.(png|jpe?g|webp)$/i.test(art.name)||!art.size||art.size>15000000))
    return message('Choose a JPG, PNG or WEBP up to 15 MB.',true);
  fields.disabled=true;
  let id='';
  try{
    message('Preparing your private upload…');
    const response=await fetch(endpoint,{method:'POST',credentials:'omit',body:JSON.stringify({
      invite,...info,permission:data.has('permission'),
      files:files.map(f=>({ext:f.name.split('.').pop().toLowerCase(),size:f.size}))
    })});
    const result=await response.json();
    if(!result.id||result.links?.length!==files.length) throw Error();
    id=result.id;
    // Write the required song last so artwork failures never look like a complete submission.
    for(let i=files.length-1;i>=0;i--){
      message(i?'Uploading artwork…':'Uploading your track. Keep this page open…');
      const url=new URL(result.links[i]);
      if(url.protocol!=='https:'||!['content.dropboxapi.com','dl.dropboxusercontent.com'].includes(url.hostname)) throw Error();
      const uploaded=await fetch(url,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/octet-stream'},body:files[i]});
      if(!uploaded.ok) throw Error();
    }
    form.reset();
    fields.hidden=true;
    message('Drop received! Your reference is '+id+'. We’ll follow up by email.');
  }catch{
    fields.disabled=false;
    message('Upload could not be confirmed. '+(id?'Reference '+id+'. ':'')+'Please check your connection or DM DropDex for help.',true);
  }
};
