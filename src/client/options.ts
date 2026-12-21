/**
 * Testing options from the address: ?name=value, or words after a # joined by
 * hyphens (#perf, #nobake, #perf-nobake). Some hosts (a Claude test page) pass
 * on only the # part, which is why both are read. A resolution can only be
 * pinned with ?res=. (The camera has its own panel: see render3d/camera.ts.)
 */
const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const words = new Set((typeof location === 'undefined' ? '' : location.hash.slice(1)).toLowerCase().split('-').filter(Boolean));

/** The ?name= value, if given. */
export const option = (name: string) => query.get(name);
/** True if ?name is given (with any value but 0) or #name is one of the words after the #. */
export const flag = (name: string) => words.has(name) || (query.has(name) && query.get(name) !== '0');
