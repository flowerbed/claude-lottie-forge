// lf.js — shared helpers for the lottie-forge render templates.
// lottie-web is driven with goToAndStop(frame, true): a pure function of time, so renders are deterministic.
(function () {
  const S = mg.spec();
  // the Lottie data: spec.lottie, or the spec itself if it is a raw Lottie file
  const dataOf = s => (s && s.lottie) ? s.lottie : (s && s.v && s.layers ? s : null);
  const secs = d => (d.op - d.ip) / d.fr;
  function load(container, data) {
    const anim = lottie.loadAnimation({
      container, renderer: 'svg', loop: false, autoplay: false,
      animationData: JSON.parse(JSON.stringify(data)),
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false },
    });
    anim.setSubframe(true);
    return new Promise(res => { if (anim.isLoaded) res(anim); anim.addEventListener('DOMLoaded', () => res(anim)); setTimeout(() => res(anim), 3000); });
  }
  // show local time `lt` (seconds) of an animation; loops = how many plays before holding the last frame (Infinity ok)
  function show(anim, data, lt, loops = Infinity) {
    const d = secs(data);
    let f;
    if (lt <= 0) f = 0;
    else if (lt >= d * loops) f = data.op - data.ip - 0.001;
    else f = (lt % d) * data.fr;
    anim.goToAndStop(Math.min(f, data.op - data.ip - 0.001), true);
  }
  window.lf = { S, dataOf, secs, load, show };
})();
