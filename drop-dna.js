(() => {
  const $ = id=>document.getElementById(id);
  const {questions,prepare,match} = DropDNA;
  const answers=[];
  let pool, storyURL;
  const track=(event,details={})=>window.trackDropDex?.('dna_'+event,details);
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const label=k=>k.replaceAll('_',' ');
  const art=d=>d.card_path.replace(/^(assets\/cards\/DROP007[23]_Throwin)_Elbows/, '$1__Elbows')
    .replace(/^(assets\/cards\/DROP026[345]_Again)_Fuck/, '$1__Fuck').split('/').map(encodeURIComponent).join('/');
  const link=d=>'drop.html?id='+encodeURIComponent(d.dropdex_id);
  const descriptions={
    'Impact Cannon':'You live for the split second the whole crowd hits the rail together.',
    'Filth Monster':'You know it’s good when you turn to your friends and everyone’s making the same bass face.',
    'Technical Weapon':'You’re still catching little details on the fifth replay.',
    'Vacuum Striker':'You love that moment the room goes silent and the bass rushes back in.',
    'Pressure Engine':'You feel the build in your chest before the drop even lands.',
    'Groove Driver':'You find the pocket in the rhythm and stay there.',
    'Melodic Weapon':'You’re still humming the hook when the lights come on.',
    'Cinematic':'You love a drop big enough to make the whole stage feel like a movie.'
  };
  function focus(el) {
    el.focus({preventScroll:true});
    $('dna').scrollIntoView({block:'start'});
  }
  function question(i,initial=false) {
    const [title,opts]=questions[i];
    $('step').innerHTML=`
      <div class="tag">Question 0${i+1} / 05</div>
      <div class="meter" aria-hidden="true">${questions.map((_,j)=>'<i class="'+(j<=i?'lit':'')+'"></i>').join('')}</div>
      <h2 tabindex="-1">${title}</h2>
      <div class="choices">${opts.map(([text],j)=>`
        <button class="option" aria-pressed="${answers[i]===j}"><span>0${j+1}</span>${text}</button>`).join('')}</div>
      ${i?'<button class="action" id="back">← Back</button>':''}`;
    if(!initial) focus($('step').querySelector('h2'));
    if(i) $('back').onclick=()=>question(i-1);
    $('step').querySelectorAll('.option').forEach((btn,j)=>btn.onclick=()=>{
      if(!answers.length) track('start');
      answers[i]=j;
      if(i+1<questions.length) question(i+1);
      else result();
    });
  }
  function result(){
    const {keys,picks,ranked,pack}=match(pool,answers);
    const top=picks[0], d=top.d;
    const best=m=>[...new Set(keys)].sort((a,b)=>m.p[b]-m.p[a]).slice(0,3);
    const stat=(d,k)=>label(k)+' '+d[k+'_score_abs'].toFixed(1);
    const stats=m=>'<div class="stats">'+best(m).map(k=>'<span>'+stat(m.d,k)+'</span>').join('')+'</div>';
    const card=m=>`<a class="tile" href="${link(m.d)}"><img src="${art(m.d)}" alt="">
      <div><div class="tag">Cue ${esc(m.d.drop_time_display)} ↗</div><h3>${esc(m.d.track)}</h3>
      <p>${esc(m.d.artist)}</p>${stats(m)}</div></a>`;
    $('quiz').hidden=true;
    $('result').hidden=$('collect').hidden=false;
    $('result').innerHTML=`
      <div class="feature"><div>
      <div class="tag">Your Drop DNA / 01</div>
      <h1 tabindex="-1"><em>${esc(d.drop_class)}</em></h1>
      <p>${descriptions[d.drop_class]||'Your closest match in the Archive.'}</p>
      <h3>${esc(d.track)}</h3>
      <p>${esc(d.artist)} · Cue ${esc(d.drop_time_display)}</p>
      <div class="tag">Standout traits / scores out of 100</div>
      ${stats(top)}
      <a class="action green" href="${link(d)}">Explore your card ↗</a>
      <button class="action" id="story">Download Story ↓</button>
      <div id="feedback" role="status" class="note"></div></div>
      <a href="${link(d)}"><img id="winner" src="${art(d)}" alt="${esc(d.track)} trading card"></a></div>
      <details><summary>How did my answers match this card?</summary>
      <p>Each answer counts equally and picks two measurements. These are the actual scores on your closest drop.</p>
      ${answers.map((a,i)=>`<p><b>${questions[i][1][a][0]}</b><br>${keys.slice(2*i,2*i+2).map(k=>stat(d,k)).join(' · ')}</p>`).join('')}
      <p>We compare each score with the Archive using percentiles, splitting ties equally. A quarter of your match comes from the average of your ten selected percentiles. Three quarters comes from how far that average stands above the card’s own average across all quiz traits. Repeated traits count each time.</p>
      <p>${ranked.length} drops have all your selected measurements. We take the best match per artist and track. The three highlights are your highest percentile traits, shown as original scores. Your profile is the top card’s actual DropDex class.</p></details>
      <section><div class="tag">02 + 03 / Your other matches</div><h2>Keep <em>listening.</em></h2>
      <div class="more">${picks.slice(1).map(card).join('')}</div>
      <button class="action" id="again">Take it again ↻</button></section>`;
    $('pack-match').innerHTML=pack ?
      `<p>We ran the same match across Series 1. Your closest card is <strong>${esc(pack.d.track)}</strong> · ${esc(pack.d.rarity)}.</p>${card(pack)}` : '';
    $('collect').hidden=!pack;
    focus($('result').querySelector('h1'));
    track('complete',{drop_id:d.dropdex_id,drop_class:d.drop_class,series_match:pack?.d.dropdex_id});
    $('again').onclick=()=>{
      if(storyURL) URL.revokeObjectURL(storyURL);
      storyURL=null;
      answers.length=0;
      $('result').hidden=$('collect').hidden=true;
      $('quiz').hidden=false;
      question(0);
    };
    $('story').onclick=()=>download(d,best(top).map(k=>stat(d,k)));
  }
  async function download(d,stats) {
    const btn=$('story'), msg=$('feedback'), card=$('winner');
    btn.disabled=true;
    try {
      if(!storyURL){
        msg.textContent='Preparing Story…';
        const logo=new Image();
        logo.src='assets/logos/dropdex_logo_tm.png';
        await Promise.all([logo.decode(),card.decode(),document.fonts.ready]);
        const c=document.createElement('canvas');
        c.width=1080; c.height=1920;
        const g=c.getContext('2d'), lime='#a1ed1b';
        const bg=g.createRadialGradient(540,970,300,540,970,950);
        bg.addColorStop(0,'#2a4819'); bg.addColorStop(1,'#050706');
        g.fillStyle=bg;g.fillRect(0,0,1080,1920);
        g.globalCompositeOperation='screen';g.drawImage(logo,310,36,460,240);
        g.globalCompositeOperation='source-over';g.textAlign='center';
        function line(t,y,size,color,mono=false){
          g.fillStyle=color;
          g.font=mono?size+'px "DM Mono",monospace':'800 '+size+'px "Barlow Condensed",sans-serif';
          g.fillText(t,540,y,975);
        }
        line('MY DROP DNA',290,40,'white',true);
        line(d.drop_class.toUpperCase(),407,115,lime);
        window.drawWatermarkedCard(g,card,logo,190,470,700,980);
        line(d.track.toUpperCase(),1540,74,'white');
        line(d.artist,1600,48,lime);
        line(stats.join('  /  ').toUpperCase(),1670,32,'white',true);
        line('dropdexlabs.com/drop-dna.html',1750,36,lime,true);
        const blob=await new Promise(resolve=>c.toBlob(resolve));
        if(!btn.isConnected) return;
        storyURL=URL.createObjectURL(blob);
      }
      const a=document.createElement('a');
      a.href=storyURL;a.download='DropDex-DNA-'+d.dropdex_id+'.png';
      msg.replaceChildren(a);a.textContent='Save your Story PNG ↓';a.click();
      track('story_download',{drop_id:d.dropdex_id});
    } catch {
      msg.textContent='Couldn’t build your Story. Please try again.';
    } finally {btn.disabled=false;}
  }
  fetch('data/archive.json').then(r=>r.json()).then(data=>{
    const titles={"Can_t Get Enough":"Can't Get Enough","don_t stop":"don't stop",
      "Throwin_ Elbows":"Throwin' Elbows","Bass Cannon (Flux_s Version)":"Bass Cannon (Flux's Version)"};
    for(const d of data) if(Object.hasOwn(titles,d.track)) d.track=titles[d.track];
    pool=prepare(data);
    if(pool.length<3) throw Error();
    question(0,true);
  }).catch(()=>{ $('step').innerHTML='Couldn’t load the Archive. <a href="drop-dna.html">Try again ↗</a>'; });
})();
