export interface Range {
  id: string;
  name: string;
  min: number;
  max: number;
}

export const processImage = (
  imageSrc: string,
  ranges: Range[]
): Promise<{ range: Range; dataUrl: string }[]> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return reject(new Error("Could not get 2d context"));

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const results = ranges.map((range) => {
        const newCanvas = document.createElement("canvas");
        newCanvas.width = img.width;
        newCanvas.height = img.height;
        const newCtx = newCanvas.getContext("2d", { willReadFrequently: true });
        if (!newCtx) return null;

        const newImageData = newCtx.createImageData(img.width, img.height);
        const newData = newImageData.data;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          // Skip completely transparent pixels
          if (a === 0) continue;

          // Standard relative luminance (perceived brightness)
          const luminance = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

          if (luminance >= range.min && luminance <= range.max) {
            newData[i] = r;
            newData[i + 1] = g;
            newData[i + 2] = b;
            newData[i + 3] = a;
          } else {
            newData[i + 3] = 0; // Set out-of-range pixels to transparent
          }
        }

        newCtx.putImageData(newImageData, 0, 0);
        return { range, dataUrl: newCanvas.toDataURL("image/png") };
      });

      resolve(results.filter((res): res is { range: Range; dataUrl: string } => res !== null));
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = imageSrc;
  });
};
