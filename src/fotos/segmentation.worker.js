import * as ort from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import mjs from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {
  wasm: new URL(wasm, self.location.href).href,
  mjs: new URL(mjs, self.location.href).href,
};
const source =
  "https://huggingface.co/Xenova/segformer-b0-finetuned-cityscapes-1024-1024/resolve/64e537ca2bf6bf2afc13727ee6bb61cfca9e1048/onnx/model_quantized.onnx";
let session;
async function run(blob) {
  session ??= ort.InferenceSession.create(source, {
    executionProviders: ["wasm"],
  });
  const net = await session;
  const image = await createImageBitmap(blob);
  if (Math.abs(image.width / image.height - 2) > 0.03) {
    image.close();
    throw Error("Formato panorámico incorrecto");
  }
  // Preserve the horizon and remove the vehicle roof and zenith.
  const cv = new OffscreenCanvas(640, 192),
    ctx = cv.getContext("2d");
  ctx.drawImage(
    image,
    0,
    image.height * 0.2,
    image.width,
    image.height * 0.6,
    0,
    0,
    640,
    192,
  );
  const data = ctx.getImageData(0, 0, 640, 192).data,
    N = 640 * 192,
    input = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    input[i] = (data[4 * i] / 255 - 0.485) / 0.229;
    input[i + N] = (data[4 * i + 1] / 255 - 0.456) / 0.224;
    input[i + 2 * N] = (data[4 * i + 2] / 255 - 0.406) / 0.225;
  }
  const { logits } = await net.run({
    pixel_values: new ort.Tensor("float32", input, [1, 3, 192, 640]),
  });
  const n = 160 * 48,
    labels = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let k = 1; k < 19; k++)
      if (logits.data[k * n + i] > logits.data[best * n + i]) best = k;
    labels[i] = best;
  }
  const flipped = await createImageBitmap(image, { imageOrientation: "flipY" });
  image.close();
  return { labels, image: flipped };
}
let queue = Promise.resolve();
self.onmessage = ({ data: { id, blob } }) => {
  queue = queue.then(async () => {
    try {
      const { labels, image } = await run(blob);
      self.postMessage({ labels, image, id }, [labels.buffer, image]);
    } catch (e) {
      self.postMessage({ id, error: String(e) });
    }
  });
};
