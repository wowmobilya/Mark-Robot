# Barcode fallback

`zxing-browser.min.js` is the unmodified UMD distribution of `@zxing/browser` 0.2.1 from https://github.com/zxing-js/browser. It is loaded only when the browser does not provide a usable native `BarcodeDetector`. The bundled browser library is MIT licensed; its ZXing core dependency is Apache 2.0 licensed. The bundled ts-custom-error dependency is MIT licensed. Their license texts are included alongside the distribution.

# Accounting motion

The build tool [spring-easing 2.3.3](https://github.com/okikio/spring-easing) by Okiki Ojo (MIT) generates the glyph response for the Accounting dashboard, menu and dialogs. Run `node scripts/build-ui-motion.cjs` to regenerate the curves and `node scripts/build-ui-motion.cjs --check` to check them. The offline app ships the CSS samples in `ui-motion.css` without a runtime dependency or CDN. The fallback uses cubic easing. The shared motion preference and reduced-motion media query take precedence.
