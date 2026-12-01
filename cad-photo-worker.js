importScripts('./vendor/mediapipe-interactive/package/vision_bundle.js');
const {FilesetResolver, InteractiveSegmenter} = Vision;

self.onmessage = async ({data}) => {
  let segmenter;
  try {
    const {outlineFromMask} = await import('./cad-photo-contour.mjs');
    const vision = await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe-interactive/package/wasm/', self.location.href).href);
    segmenter = await InteractiveSegmenter.createFromOptions(vision, {
      baseOptions: {modelAssetPath: new URL('./vendor/mediapipe-interactive/interactive_segmentation.task', self.location.href).href, delegate: 'CPU'}
    });
    segmenter.setImage(data.image);
    const result = segmenter.segment([{brushMode: 1, point: [{x: data.x, y: data.y}], isCompleted: true}]);
    const width = result.width, height = result.height;
    const mask = Uint8Array.from(result.getAsFloat32Array(), value => value >= 0.5 ? 1 : 0);
    result.close();
    const boundary = outlineFromMask(mask, width, height, Math.floor(data.x * width), Math.floor(data.y * height));
    if (boundary.length < 3) throw new Error('No outline');
    self.postMessage({boundary, width, height});
  } catch (error) {
    self.postMessage({error: String(error)});
  } finally {
    data.image.close();
    segmenter?.close();
  }
};
