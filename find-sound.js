// Both pages pass their existing Archive response so the picker never fetches a second copy.
(() => {
  const moods = [
    ['neck','Break My Neck',['aggression','shock','attack'],
      ['the bite in the bass','the sudden change as the drop lands','the sharp edge of each hit'],[2,4,14,5,2,21,7,3,15,4,2,10,3]],
    ['chest','Feel It in My Chest',['weight','mass','sustain'],
      ['the low end pushing through','how full the bass sounds','how long the sound hangs after each hit'],[2,5,9,16,19,17,11,6,10,14,10,6,2]],
    ['chills','Give Me Goosebumps',['tonality','cinematic','melodic_payoff'],
      ['the notes moving under the bass','the scale of the sound as it opens up','how the melody resolves when the drop lands'],[2,3,5,9,14,20,13,7,4,7,10,5,2]],
    ['weird','Get Weird',['wonk','groove','texture'],
      ['the wobble in the bass','the bounce between hits','the grain in the sound'],[4,11,3,6,15,8,17,5,11,3,18,7,3]],
    ['filthy','Make It Filthy',['nasty','melt','aggression'],
      ['the growl in the bass','how the sounds smear into one another','the bite behind the hits'],[4,13,9,16,5,19,14,11,6,16,10,12,3]],
    ['build','Make Me Wait for It',['tension','charge_up','build'],
      ['the tension just before the hit','the rising energy in the buildup','the contrast between the build and the release'],[2,3,4,5,6,8,10,12,15,19,2,2,21]]
  ];
  const label = key => key.replaceAll('_',' ');
  const score = (d,k) => d[k+'_score_abs'];
  function element(tag,cls,text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  // Use tied midranks so every trait carries the same weight regardless of its spread.
  function percentiles(rows,k) {
    const ordered = rows.map(d=>score(d,k)).filter(Number.isFinite).sort((a,b)=>a-b);
    const ranks = new Map();
    for (let i=0;i<ordered.length;) {
      let end=i+1;
      while (ordered[end]===ordered[i]) end++;
      ranks.set(ordered[i], (i+end)/(2*ordered.length));
      i=end;
    }
    return ranks;
  }
  function picks(data, keys) {
    const ranks = keys.map(k=>percentiles(data,k));
    const seen = new Set();
    return data.filter(d=>d.dropdex_id && d.track && keys.every(k=>Number.isFinite(score(d,k))))
      .map(d=>{
        const values=keys.map((k,i)=>ranks[i].get(score(d,k)));
        return {d, rating:values.reduce((a,b)=>a+b,0)/keys.length, lead:values.indexOf(Math.max(...values)), peak:Math.max(...values)};
      })
      .sort((a,b)=>b.rating-a.rating || a.d.dropdex_id.localeCompare(b.d.dropdex_id))
      .filter(({d})=>{
        const title=d.track.trim().toLowerCase();
        if (seen.has(title)) return false;
        seen.add(title);
        return true;
      });
  }
  document.addEventListener('dropdex:archive-ready', ({detail:data}) => {
    const section=document.getElementById('find-your-sound');
    if (!section || !data.length) return;
    const tiles=section.querySelector('.fs-tiles');
    const panel=section.querySelector('.fs-panel');
    const grid=section.querySelector('.fs-results');
    const status=section.querySelector('.fs-status');
    const next=section.querySelector('.fs-next');
    const reset=section.querySelector('.fs-reset');
    const page=document.body.classList.contains('page-index')?'home':'archive';
    let active, list=[], offset=0;
    const track=(event,details={})=>window.trackDropDex?.(event,{sound_choice:active[0],link_placement:page,...details});
    function card({d,lead,peak}) {
      const [, ,keys,cues]=active;
      const link=element('a','fs-result');
      link.href='drop.html?id='+encodeURIComponent(d.dropdex_id);
      const img=element('img','fs-art');
      img.alt='';
      img.loading='lazy';
      img.src=d.card_path.replace(/^(assets\/cards\/DROP007[23]_Throwin)_Elbows/,'$1__Elbows')
        .replace(/^(assets\/cards\/DROP026[345]_Again)_Fuck/,'$1__Fuck').split('/').map(encodeURIComponent).join('/');
      const info=element('div','fs-info');
      info.append(element('small','fs-time','Drop '+d.drop_no+' · '+d.drop_time_display+' ↗'),
        element('h4','',d.track),element('span','fs-artist',d.artist));
      const comparison = element('strong','fs-comparison',label(keys[lead])+' · Top '+Math.max(1,Math.ceil((1-peak)*100))+'%');
      const cue=element('p','fs-cue',(active[0]==='build'?'Start before '+d.drop_time_display+' and listen for ':'Listen for ')+cues[lead]+'.');
      const stats=element('div','fs-scores');
      for(const k of keys) stats.append(element('span','',label(k)+' '+Math.round(score(d,k))));
      cue.prepend(comparison);
      link.append(img,info,cue,stats);
      link.addEventListener('click',()=>track('sound_pick_open',{drop_id:d.dropdex_id}));
      return link;
    }
    function display() {
      const results=list.slice(offset,offset+3);
      status.textContent=active[1]+' · '+(results.length?'Picks '+(offset+1)+'–'+(offset+results.length):'No matches yet');
      grid.replaceChildren(...results.map(card));
      next.hidden=offset+3>=list.length;
      panel.hidden=false;
    }
    function moveToPicks() {
      status.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
    function choose(mood,user) {
      active=mood;
      list=picks(data,mood[2]);
      offset=0;
      for(const el of tiles.children) el.setAttribute('aria-pressed',String(el.dataset.sound===mood[0]));
      display();
      if(user) {
        track('sound_select');
        moveToPicks();
      }
    }
    for(const mood of moods) {
      const [id,name,keys,,heights]=mood;
      const btn=element('button','fs-tile');
      btn.type='button';
      btn.dataset.sound=id;
      btn.setAttribute('aria-pressed','false');
      btn.setAttribute('aria-controls','fs-picks');
      const bars=element('span','fs-bars');
      bars.setAttribute('aria-hidden','true');
      for(const h of heights) {
        const bar=element('i','');
        bar.style.height=h*2+'px';
        bars.append(bar);
      }
      btn.append(bars,element('strong','',name),element('small','',keys.map(label).join(' · ')));
      btn.addEventListener('click',()=>{
        history.replaceState(null,'','#sound-'+id);
        choose(mood,true);
      });
      tiles.append(btn);
    }
    next.addEventListener('click',()=>{
      offset+=3;
      display();
      track('sound_more',{pick_start:offset+1});
      moveToPicks();
    });
    reset.addEventListener('click',()=>{
      history.replaceState(null,'','#find-your-sound');
      const current=tiles.querySelector('[aria-pressed="true"]');
      current.setAttribute('aria-pressed','false');
      panel.hidden=true;
      current.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    });
    section.hidden=false;
    const shared=moods.find(m=>location.hash==='#sound-'+m[0]);
    if(shared) choose(shared,false);
    // Restore the target when late loading of the picker moves an existing anchor.
    const anchor=shared?panel:document.getElementById(location.hash.slice(1));
    if(anchor && !window.scrollY) anchor.scrollIntoView({block:'start',behavior:'instant'});
    else if(anchor && location.hash==='#collection') anchor.scrollIntoView({block:'start',behavior:'instant'});
  }, {once:true});
})();
