// Apply only when exporting. Coordinates are relative to the card, including in Stories.
window.drawWatermarkedCard = function (ctx, card, logo, x, y, w, h) {
  ctx.save();
  ctx.translate(x,y);
  ctx.drawImage(card,0,0,w,h);
  // The logo has a black background. Screen keeps the fingerprint visible through it.
  const width = w * 0.46;
  const height = width * logo.naturalHeight / logo.naturalWidth;
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.56;
  ctx.drawImage(logo,(w-width)/2,h*0.338-height/2,width,height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.82;
  ctx.textAlign = 'center';
  ctx.font = '500 '+(w*0.029)+'px "DM Mono", monospace';
  ctx.fillStyle = '#f6fff2';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = w*0.006;
  ctx.fillText('dropdexlabs.com', w/2, h*0.384);
  ctx.restore();
};
