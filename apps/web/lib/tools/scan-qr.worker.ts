import jsQR from "jsqr";

// Return only a read result. A QR can contain Wi-Fi credentials or contact details.
self.onmessage = ({ data }: MessageEvent<ImageData>): void => {
  const code = jsQR(data.data, data.width, data.height, {
    inversionAttempts: "attemptBoth",
  });
  self.postMessage(!!code);
};
