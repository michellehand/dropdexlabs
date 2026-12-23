// Each answer contributes one fifth. Within an answer both measurements count equally.
const DropDNA = (() => {
  // Series 1 launch calendar, in reveal order. Keep IDs stable when ranks change.
  const series = new Set([
    'DROP0236', 'DROP0053', 'DROP0254', 'DROP0131', 'DROP0165',
    'DROP0270', 'DROP0200', 'DROP0089', 'DROP0035', 'DROP0311',
    'DROP0137', 'DROP0275', 'DROP0181', 'DROP0113', 'DROP0063',
    'DROP0123', 'DROP0092', 'DROP0013', 'DROP0195', 'DROP0139'
  ]);
  const questions = [
    ['The bass hits. What’s your first move?', [
      ['Head straight into the rail', 'aggression','attack'],
      ['Lean back and let the subs hit my chest','weight','mass'],
      ['Catch the bounce with my whole body','groove','wonk'],
      ['Hands up. I’m singing the melody','melodic_presence','tonality']
    ]],
    ['What gets you during the build?', [
      ['The whole room goes quiet for a beat','vacuum_tension','shock'],
      ['The pressure keeps climbing','pressure_tension','charge_up'],
      ['It feels like the final scene of a movie','cinematic','build'],
      ['A melody I know is about to come back','melodic_payoff','harmonic_richness']
    ]],
    ['Pick the bass sound you’d chase across a festival.', [
      ['A filthy, snarling growl','nasty','aggression'],
      ['A low rumble that never lets up','low_end_sustain','weight'],
      ['Something wobbly and a little unhinged','wonk','melt'],
      ['Crisp layers I can pick apart','technical','production']
    ]],
    ['Halfway through the drop, what keeps you hooked?', [
      ['Every hit lands like a punch','power','attack'],
      ['The rhythm locks me into a groove','groove','flow'],
      ['Little changes in the sound on every beat','texture','technical'],
      ['The notes keep taking a new turn','tonal_motion','tonality']
    ]],
    ['Which part are you rewinding on the ride home?', [
      ['The switch that caught everyone off guard','shock','tension'],
      ['That massive wall of bass','mass','sustain'],
      ['The sound that made us all pull a bass face','nasty','melt'],
      ['The part that gave me goosebumps','cinematic','melodic_payoff']
    ]]
  ];
  const key = k => k+'_score_abs';
  const traits = [...new Set(questions.flatMap(([,opts])=>opts.flatMap(o=>o.slice(1))))];
  function prepare(rows) {
    // Midrank percentiles avoid favoring metrics with higher baselines.
    const ranks = {};
    for (const k of traits) {
      const a = rows.map(d=>d[key(k)]).filter(Number.isFinite).sort((a,b)=>a-b);
      ranks[k] = new Map();
      for (let i=0;i<a.length;) {
        let j=i+1;
        while (a[j]===a[i]) j++;
        ranks[k].set(a[i], (i+j)/(2*a.length));
        i=j;
      }
    }
    return rows.map(d=>{
      const p = Object.fromEntries(traits.map(k=>[k,ranks[k].get(d[key(k)])]));
      const measured = Object.values(p).filter(Number.isFinite);
      const baseline = measured.reduce((a,b)=>a+b,0)/measured.length;
      return {d,p,baseline};
    });
  }
  function match(pool, answers) {
    const keys = questions.flatMap(([,opts],i)=>opts[answers[i]].slice(1));
    const ranked = pool.filter(({p})=>keys.every(k=>Number.isFinite(p[k])))
      .map(({d,p,baseline})=>{
        const strength = keys.reduce((s,k)=>s+p[k],0)/keys.length;
        // Blend absolute strength with the contrast against this card's typical percentile.
        const fit = 0.25*strength + 0.75*(strength-baseline);
        return {d,p,fit};
      })
      .sort((a,b)=>b.fit-a.fit || a.d.dropdex_id.localeCompare(b.d.dropdex_id));
    const seen = new Set();
    const picks = ranked.filter(({d})=>{
      const song = (d.artist+'|'+d.track).trim().toLowerCase();
      if (seen.has(song)) return false;
      seen.add(song);
      return true;
    }).slice(0,3);
    return {keys, picks, ranked, pack:ranked.find(m=>series.has(m.d.dropdex_id))};
  }
  return {questions,prepare,match};
})();
