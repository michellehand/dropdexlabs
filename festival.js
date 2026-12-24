// The two layers share the coordinate system of the original still.
document.querySelectorAll('.festival').forEach(frame => {
  const fit = () => frame.style.setProperty('--fit',Math.max(frame.clientWidth/885,frame.clientHeight/1600));
  fit();
  new ResizeObserver(fit).observe(frame);
});
