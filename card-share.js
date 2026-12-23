// Render on demand. Keep the original printed card intact and leave space for Story controls.
window.setupCardShare = function (root, drop) {
  const id = drop.dropdex_id;
  const name = drop.artist + ' — ' + drop.track;
  const url = 'https://dropdexlabs.com/share/' + id + '.html';
  const trigger = root.querySelector('#share-drop');
  const panel = document.createElement('dialog');
  panel.className = 'share-panel';
  panel.setAttribute('aria-labelledby', 'share-heading');
  panel.innerHTML = `
    <div class="share-layout">
      <canvas width="1080" height="1920" aria-label="Story preview" role="img"></canvas>
      <form method="dialog">
        <h2 id="share-heading">Share this drop</h2>
        <button type="button" class="dd-btn dd-main" data-send>Share card ↗</button>
        <button type="button" class="dd-btn" data-copy>Copy link</button>
        <a class="dd-btn" data-card hidden>Download Card ↓</a>
        <a class="dd-btn" data-save hidden>Download Story ↓</a>
        <button type="button" class="dd-btn" id="share-challenge" hidden>Challenge a friend ↗</button>
        <input aria-label="Link to copy" readonly hidden>
        <small role="status"></small>
        <button class="dd-btn">Close ×</button>
      </form>
    </div>`;
  root.append(panel);
  const find = sel => panel.querySelector(sel);
  const canvas = find('canvas'), save = find('[data-save]'), status = find('small');
  const manual = find('input'), send = find('[data-send]');
  const track = method => window.trackDropDex?.('card_share', {drop_id:id, share_method:method});
  const native = typeof navigator.share === 'function';
  if (!native) {
    send.hidden = true;
    find('[data-copy]').classList.add('dd-main');
    find('#share-challenge').textContent = 'Copy challenge link';
  }
  async function copy(link, challenge = false) {
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = challenge ? 'Arena challenge link copied!' : 'Card link copied!';
      track(challenge ? 'challenge_copy' : 'copy');
    } catch {
      manual.value = link;
      manual.hidden = false;
      manual.focus();
      manual.select();
      status.textContent = 'Select and copy this link.';
    }
  }
  async function share(challenge) {
    const link = challenge ? new URL(root.querySelector('#hero-match').href).href : url;
    if (!native) return copy(link, challenge);
    try {
      await navigator.share({
        title: name + ' | DropDex', url: link,
        text: challenge ? 'Which drop can beat ' + name + '?' :
          name + ' · Jump to ' + drop.drop_time_display + '.'
      });
      track(challenge ? 'challenge_native' : 'native');
    } catch (err) {
      if (err.name !== 'AbortError') await copy(link, challenge);
    }
  }
  send.onclick = () => share(false);
  find('[data-copy]').onclick = () => copy(url);
  find('#share-challenge').onclick = () => share(true);
  const cardSave = find('[data-card]');
  cardSave.onclick = () => track('card_download');
  save.onclick = () => track('story_download');

  async function story() {
    const logo = new Image(), card = root.querySelector('.dd-expand img');
    logo.src = 'assets/logos/dropdex_logo_tm.png';
    await Promise.all([logo.decode(), card.decode(), document.fonts.ready]);
    const ctx = canvas.getContext('2d');
    const green = '#a1ed1b';
    const glow = ctx.createRadialGradient(540,970,340,540,970,920);
    glow.addColorStop(0,'#28431c');
    glow.addColorStop(1,'#050706');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,1080,1920);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(logo,285,40,510,267);
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    function line(text, y, size, color, mono = false) {
      ctx.fillStyle = color;
      do {
        ctx.font = size-- + 'px ' + (mono ? '"DM Mono", monospace' : '"Barlow Condensed", sans-serif');
        if (!mono) ctx.font = '800 ' + ctx.font;
      } while (ctx.measureText(text).width > 970 && size > 32);
      ctx.fillText(text,540,y,970);
    }
    line(drop.track.toUpperCase(),340,92,'#fff');
    line(drop.artist,407,54,green);
    window.drawWatermarkedCard(ctx,card,logo,150,464,780,1092);
    line('ARCHIVE RANK #' + drop.dropdex_rank_global + '  /  ' + drop.rarity.toUpperCase() + '  /  ' + drop.drop_time_display,1638,39,green,true);
    line('dropdexlabs.com  /  ' + id,1718,34,'#fff',true);
    const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
    if (!blob) throw Error('Story encoding failed');
    save.href = URL.createObjectURL(blob);
    save.download = 'DropDex-' + id + '-Story.png';
    save.hidden = false;
    const plain = document.createElement('canvas');
    plain.width = card.naturalWidth;
    plain.height = card.naturalHeight;
    window.drawWatermarkedCard(plain.getContext('2d'),card,logo,0,0,plain.width,plain.height);
    const png = await new Promise(resolve => plain.toBlob(resolve,'image/png'));
    if (!png) throw Error('Card encoding failed');
    cardSave.href = URL.createObjectURL(png);
    cardSave.download = 'DropDex-' + id + '-Card.png';
    cardSave.hidden = false;
  }
  let preparing = false;
  trigger.hidden = false;
  trigger.onclick = () => {
    manual.hidden = true;
    status.textContent = '';
    panel.showModal();
    track('open');
    if (preparing || !save.hidden) return;
    preparing = true;
    canvas.hidden = false;
    status.textContent = 'Preparing images…';
    story().then(() => {
      if (status.textContent === 'Preparing images…') status.textContent = '';
    }).catch(() => {
      if (!save.hidden) {
        status.textContent = 'Card unavailable. You can still save the Story.';
        return;
      }
      canvas.hidden = true;
      status.textContent = 'Images unavailable. You can still share the link.';
    }).finally(() => { preparing = false; });
  };
};
