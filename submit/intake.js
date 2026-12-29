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
// Isolate the tag from the invitation URL and all upload fields.
let producerEvent = () => {};
function startMetrics() {
  try {
    if (!['dropdexlabs.com','www.dropdexlabs.com'].includes(location.hostname) ||
        new URLSearchParams(location.search).get('dd_test') === '1' ||
        sessionStorage.getItem('dd_test') === '1' || localStorage.getItem('dd_no_analytics') === '1' ||
        document.cookie.split(';').some(c=>c.trim()==='dd_no_analytics=1')) return;
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.referrerPolicy = 'no-referrer';
    frame.src = '/submit/metrics.html';
    const queue = [];
    let ready = false;
    producerEvent = (name,stage) => {
      try {
        if (!ready) { if(queue.length<30) queue.push([name,stage]); return; }
        frame.contentWindow.postMessage({name,stage}, location.origin);
      } catch {}
    };
    frame.onload = () => {
      ready = true;
      queue.splice(0).forEach(args=>producerEvent(...args));
    };
    document.body.append(frame);
    producerEvent('producer_form_view');
    form.addEventListener('input',()=>producerEvent('producer_form_start'),{once:true});
  } catch {}
}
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
  startMetrics();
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
  producerEvent('producer_submit_attempt');
  const data=new FormData(form);
  const song=data.get('song'), art=data.get('art');
  const addArtwork=data.has('addArtwork');
  const reject = text => { producerEvent('producer_submit_error','validation'); message(text,true); };
  if(addArtwork&&!art?.name) return reject('Upload your artwork or uncheck the Artwork Edition.');
  const files=addArtwork?[song,art]:[song];
  const info=Object.fromEntries(['artist','track','email','drop'].map(k=>[k,data.get(k).trim()]));
  if(Object.values(info).some(v=>!v)) return reject('Please complete the required fields.');
  info.instagram=data.get('instagram').trim().replace(/^@/,'');
  if(!data.has('permission')) return reject('Confirm permission for a private preview.');
  // Keep contact details available during the web app rollout.
  info.contact=[info.email,info.instagram?'@'+info.instagram:'',addArtwork?'Artwork +$20':'Fingerprint'].filter(Boolean).join(' · ').slice(0,140);
  info.style=addArtwork?'both':'fingerprint';
  info.artworkAddonAccepted=addArtwork;
  if(!/\.(wav|mp3|flac)$/i.test(song.name)||!song.size||song.size>145000000)
    return reject('Choose a WAV, MP3 or FLAC file up to 145 MB.');
  if(addArtwork&&(!/\.(png|jpe?g|webp)$/i.test(art.name)||!art.size||art.size>15000000))
    return reject('Choose a JPG, PNG or WEBP up to 15 MB.');
  fields.disabled=true;
  let id='', stage='prepare';
  try{
    message('Preparing your private upload…');
    const response=await fetch(endpoint,{method:'POST',credentials:'omit',body:JSON.stringify({
      invite,...info,permission:data.has('permission'),
      files:files.map(f=>({ext:f.name.split('.').pop().toLowerCase(),size:f.size}))
    })});
    const result=await response.json();
    if(!result.id||result.links?.length!==files.length) {
      fields.disabled=false;
      producerEvent('producer_submit_error',stage);
      return message('Couldn’t start the upload. Check your full invitation link and try again, or contact archivist@dropdexlabs.com. No files were sent.',true);
    }
    id=result.id;
    // Write the required song last so artwork failures never look like a complete submission.
    for(let i=files.length-1;i>=0;i--){
      message(i?'Uploading artwork…':'Uploading your track. Keep this page open…');
      stage=i?'artwork':'audio';
      const url=new URL(result.links[i]);
      if(url.protocol!=='https:'||!['content.dropboxapi.com','dl.dropboxusercontent.com'].includes(url.hostname)) throw Error();
      const uploaded=await fetch(url,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/octet-stream'},body:files[i]});
      if(!uploaded.ok) throw Error();
    }
    producerEvent('producer_submit_success');
    form.reset();
    fields.hidden=true;
    message('Drop received! Your reference is '+id+'. We’ll follow up by email.');
  }catch{
    fields.disabled=false;
    producerEvent('producer_submit_error',stage);
    message('Upload could not be confirmed. '+(id?'Reference '+id+'. ':'')+'Please check your connection or DM DropDex for help.',true);
  }
};
