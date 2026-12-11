import '../../cad-core.js?v=592';
import {buildWorkshopExport} from './bedroom-workshop-export.mjs?v=592';

self.onmessage = async ({data}) => {
  try {
    const result = await buildWorkshopExport(self.WFCadCore, data);
    self.postMessage({result}, result.data instanceof Uint8Array ? [result.data.buffer] : []);
  } catch (error) {
    self.postMessage({error: String(error?.message || 'workshopExport')});
  }
};
