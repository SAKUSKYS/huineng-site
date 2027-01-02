(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const screenHeight = () => Math.max(1, window.HNStoryViewport?.height || innerHeight);
  const seek = top => scrollTo({top, behavior:'instant'});
  const tolerance = 1; // Browser scroll coordinates may round a fractional stop.

  function create({route, onChange}) {
    let playing = false, speed = 1, frame, previous, leg;

    function plan(stops, arrived) {
      const from = scrollY;
      const after = Math.max(from, arrived ?? from);
      const index = stops.findIndex(y => y > after + tolerance);
      if(index < 0) return null;
      const to = stops[index], height = screenHeight(), still = reduced.matches;
      const dwell = still || arrived != null || Math.abs(stops[index-1]-from) <= tolerance;
      return {
        from, to, index, height, still, elapsed:dwell ? -1400 : 0,
        duration:still ? 0 : Math.max(250, 1900*(to-from)/height)
      };
    }

    function tick(now) {
      if(!playing) return;
      const {stops} = route();
      // Keep the live reading position when a layout or motion preference changes.
      const target = stops[leg.index];
      if(!Number.isFinite(target) || Math.abs(target-leg.to) > .25 ||
          screenHeight() !== leg.height || reduced.matches !== leg.still) {
        leg = plan(stops);
        if(!leg) return pause();
      }
      const delta = previous == null ? 0 : Math.min(64, Math.max(0, now-previous));
      previous = now;
      leg.elapsed += delta*speed;
      if(leg.elapsed >= leg.duration) {
        seek(leg.to);
        leg = plan(stops, leg.to);
        if(!leg) return pause();
      } else if(leg.elapsed > 0) {
        const p = leg.elapsed/leg.duration;
        seek(leg.from + (leg.to-leg.from)*(.5-.5*Math.cos(Math.PI*p)));
      }
      frame = requestAnimationFrame(tick);
    }

    function play() {
      if(playing) return;
      const {stops} = route();
      if(stops.length < 2 || stops.at(-1)-stops[0] <= tolerance) return;
      // An instant write also cancels a native smooth jump still in flight.
      seek(scrollY >= stops.at(-1)-tolerance ? stops[0] : scrollY);
      leg = plan(stops);
      if(!leg) return;
      previous = null;
      playing = true;
      frame = requestAnimationFrame(tick);
      onChange(true);
    }
    function pause() {
      if(!playing) return;
      playing = false;
      cancelAnimationFrame(frame);
      onChange(false);
    }
    function setSpeed(n) {
      if(Number.isFinite(n) && n > 0) speed = n;
    }
    return {play, pause, setSpeed, get playing() { return playing; }};
  }
  window.HNGuidePlay = Object.freeze({create});
})();
