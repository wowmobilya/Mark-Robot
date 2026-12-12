// ZIP generation includes geometry, drilling setups and compression. Keep the
// live editor responsive and use the same exporters when module workers are unavailable.
export async function buildWorkshopExport(core, job) {
  const {workshopZip, workshopSawCsv, wardrobeFilename} = await import('./bedroom-workshop.mjs?v=596');
  const {parts, spec, name, lang, profile} = job;
  const base = wardrobeFilename(name);
  if (job.format === 'saw') return {data: workshopSawCsv(core, parts, spec), filename: base + '-Ebatlama.csv'};
  if (job.format !== 'zip') throw new RangeError('workshopExportFormat');
  return {data: workshopZip(core, parts, spec, name, lang, profile), filename: base + '.zip'};
}

export async function prepareWorkshopExport(core, job, signal) {
  const abortError = () => new DOMException('Workshop export cancelled', 'AbortError');
  if (signal?.aborted) throw abortError();

  let worker;
  if (typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./bedroom-workshop-worker.mjs?v=596', import.meta.url), {type: 'module'});
    } catch { /* Older browsers may disable module workers. */ }
  }
  if (worker) {
    const result = await new Promise((resolve, reject) => {
      const cancel = () => {cleanup();reject(abortError());};
      function cleanup() {
        signal?.removeEventListener('abort', cancel);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
      }
      worker.onmessage = ({data}) => {
        cleanup();
        if (data.error) reject(new Error(data.error));
        else resolve(data.result);
      };
      // An unavailable worker script or a non-cloneable job can still use the local exporter.
      worker.onerror = worker.onmessageerror = event => {event.preventDefault();cleanup();resolve(null);};
      signal?.addEventListener('abort', cancel, {once: true});
      try {worker.postMessage(job);}
      catch {cleanup();resolve(null);}
    });
    if (signal?.aborted) throw abortError();
    if (result) return result;
  }
  if (signal?.aborted) throw abortError();
  return buildWorkshopExport(core, job);
}
