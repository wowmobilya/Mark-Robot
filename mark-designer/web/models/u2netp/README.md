# U²-NetP foreground model

This optional Mark Designer camera asset runs locally with Microsoft's ONNX Runtime Web. Only the verified model is cached. The camera image stays in the browser worker.

- Original network and compact trained model: Xuebin Qin et al., [U²-Net](https://github.com/xuebinqin/U-2-Net), Apache License 2.0. See the adjacent LICENSE file.
- Unmodified ONNX conversion distributed by [rembg](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx). [Model selection and preprocessing](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py).
- Binary size: 4,574,861 bytes. SHA-256: 309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8. Upstream MD5: 8e83ca70e441ab06c318d82300c84806.
- This is a general salient-object mask. It does not identify furniture construction parts, measure unobserved geometry or establish fabrication accuracy.
