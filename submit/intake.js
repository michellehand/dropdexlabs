'use strict';
const endpoint = 'https://script.google.com/macros/s/AKfycbwaRW4fGPJlFlzNLhSpuIuxYNSaBs9HLxw59lQ16iylZYCGKeC7X5D1i_PGZPt4yghB/exec';
const form = document.querySelector('#intake');
const fields = form.querySelector('fieldset');
const statusBox = form.querySelector('output');
let invite = '';
const access = document.querySelector('#access');
const recover = document.querySelector('#recover');
const code = document.querySelector('#inviteCode');
const unlock = document.querySelector('#unlock');
function message(text, error=false) {
  statusBox.classList.toggle('error',error);
  statusBox.textContent=text;
}
function readInvite(value) {
  if (invite) return;
  const token = value.trim().split('#').pop().trim();
  if (!/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z0-9_-]{24,128})$/i.test(token)) {
    access.textContent = 'Your invitation link is incomplete. Copy the full link from the original email, including the part after #.';
    recover.hidden = false;
    return;
  }
  invite = token;
  code.value = '';
  access.hidden = recover.hidden = true;
  fields.disabled = fields.hidden = false;
}
unlock.onclick = () => readInvite(code.value);
code.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); readInvite(code.value); }
});
window.addEventListener('hashchange', () => readInvite(location.hash));
readInvite(location.hash);

function syncFields(){
  const inputs=form.elements;
  const addArtwork=inputs.addArtwork.checked;
  inputs.art.required=addArtwork;
  inputs.art.disabled=!addArtwork;
  inputs.art.parentElement.hidden=!addArtwork;
  if(!addArtwork) inputs.art.value='';
}
form.addEventListener('change',syncFields);
syncFields();

function setupAgreementReader() {
  const reader = document.querySelector('dialog');
  if (!reader?.showModal) return;
  const article = reader.querySelector('article');
  reader.querySelector('button').onclick = () => reader.close();
  let current;
  reader.addEventListener('close', () => current?.abort());
  for (const link of form.querySelectorAll('details a')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.textContent = link.textContent.replace(' ↗', '');
    link.addEventListener('click', async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const {signal} = current = new AbortController();
      article.textContent = 'Loading agreement…';
      reader.showModal();
      article.scrollTop = 0;
      try {
        const response = await fetch(link.href, {signal});
        if (!response.ok) throw new Error('Draft unavailable');
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const draft = doc.querySelector('main');
        if (draft?.querySelector('h1')?.textContent !== link.textContent) throw new Error('Unexpected draft');
        draft.querySelector('[data-standalone]')?.remove();
        if (!signal.aborted) article.replaceChildren(...draft.children);
      } catch {
        if (signal.aborted) return;
        const fallback = link.cloneNode(true);
        fallback.removeAttribute('aria-haspopup');
        fallback.textContent = 'Open the draft in a new tab ↗';
        article.replaceChildren('Couldn’t load the agreement here. ', fallback);
      }
    });
  }
}
setupAgreementReader();

form.onsubmit=async event=>{
  event.preventDefault();
  if (!invite || fields.disabled) return;
  const data=new FormData(form);
  const song=data.get('song'), art=data.get('art');
  const addArtwork=data.has('addArtwork');
  if(addArtwork&&!art?.name) return message('Upload your artwork or uncheck the Artwork Edition.',true);
  const files=addArtwork?[song,art]:[song];
  const info=Object.fromEntries(['artist','track','email','drop'].map(k=>[k,data.get(k).trim()]));
  if(Object.values(info).some(v=>!v)) return message('Please complete the required fields.',true);
  info.instagram=data.get('instagram').trim().replace(/^@/,'');
  if(!data.has('permission')) return message('Confirm permission for a private preview.',true);
  // Keep contact details available during the web app rollout.
  info.contact=[info.email,info.instagram?'@'+info.instagram:'',addArtwork?'Artwork +$20':'Fingerprint'].filter(Boolean).join(' · ').slice(0,140);
  info.style=addArtwork?'both':'fingerprint';
  info.artworkAddonAccepted=addArtwork;
  if(!/\.(wav|mp3|flac)$/i.test(song.name)||!song.size||song.size>145000000)
    return message('Choose a WAV, MP3 or FLAC file up to 145 MB.',true);
  if(addArtwork&&(!/\.(png|jpe?g|webp)$/i.test(art.name)||!art.size||art.size>15000000))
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
    if(!result.id||result.links?.length!==files.length) {
      fields.disabled=false;
      return message('Couldn’t start the upload. Check your full invitation link and try again, or contact archivist@dropdexlabs.com. No files were sent.',true);
    }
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
