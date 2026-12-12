import '../../cad-core.js?v=593';
import {buildWorkshopExport} from './bedroom-workshop-export.mjs?v=596';

self.onmessage = async ({data}) => {
  try {
    const result = await buildWorkshopExport(self.WFCadCore, data);
    self.postMessage({result}, result.data instanceof Uint8Array ? [result.data.buffer] : []);
  } catch (error) {
    self.postMessage({error: String(error?.message || 'workshopExport')});
  }
};
