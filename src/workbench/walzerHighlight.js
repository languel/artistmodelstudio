// Source offsets are supplied by the Walzer compiler for each event, including
// mini-notation tokens and shared controls such as the instrument name.
export function playbackSpans(score, locations, sourceLength) {
  const hits = score.events.map((event, i) => ({
    ...event,
    end: event.t + Math.max(.09, event.d),
    spans: (locations?.[i] || []).filter(s => Number.isInteger(s.start) && Number.isInteger(s.end) && s.start >= 0 && s.end <= sourceLength && s.start < s.end)
  }));
  const reach = hits.reduce((n, hit) => Math.max(n, hit.end - hit.t), 0);
  const wraps = hits.filter(hit => hit.end > score.seconds);
  return (time, loop, intensity) => {
    const spans = new Map();
    const light = hit => {
      const threshold = hit.p?.intensity ?? score.tracks[hit.track]?.intensity ?? 0;
      if (threshold && intensity < threshold - .087) return;
      for (const { start, end } of hit.spans) spans.set(start + ':' + end, { start, end, track: hit.track });
    };
    let lo = 0, hi = hits.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (hits[mid].t < time - reach) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < hits.length && hits[i].t <= time; i++) if (hits[i].end > time) light(hits[i]);
    if (loop) for (const hit of wraps) if (hit.end > time + score.seconds) light(hit);
    return [...spans.values()];
  };
}
