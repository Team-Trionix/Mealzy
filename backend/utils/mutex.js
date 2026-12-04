const chains = new Map();   
const waiting = new Map();  
const stats = { acquired: 0, peakWaiting: 0 };

async function run(key, fn) {
  key = String(key);
  const n = (waiting.get(key) || 0) + 1;
  waiting.set(key, n);
  if (n - 1 > stats.peakWaiting) stats.peakWaiting = n - 1; 

  const prev = chains.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((res) => { release = res; });
  const tail = prev.then(() => gate);
  chains.set(key, tail);

  await prev;               
  stats.acquired += 1;
  try {
    return await fn();      
  } finally {
    const left = waiting.get(key) - 1;
    if (left <= 0) { waiting.delete(key); if (chains.get(key) === tail) chains.delete(key); }
    else waiting.set(key, left);
    release();
  }
}

const info = () => ({
  locksHeld: waiting.size,
  waitingCallers: [...waiting.values()].reduce((s, n) => s + Math.max(n - 1, 0), 0),
  acquired: stats.acquired,
  peakWaiting: stats.peakWaiting,
});

module.exports = { run, info };
