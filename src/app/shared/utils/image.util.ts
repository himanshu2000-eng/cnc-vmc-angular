const MAX_SIZE = 1280;
const QUALITY = 0.75;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function compressImage(
  dataUrl: string,
  fileName: string,
  fileType: string
): Promise<{ dataUrl: string; contentType: string; fileName: string; size: number } | null> {
  return new Promise((resolve) => {
    const image = new Image();

    image.onload = () => {
      let width = image.width;
      let height = image.height;

      if (width > MAX_SIZE || height > MAX_SIZE) {
        if (width > height) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        } else {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');

      if (!context) {
        resolve(null);
        return;
      }

      context.drawImage(image, 0, 0, width, height);

      const requestedType = fileType === 'image/jpeg' || fileType === 'image/jpg' ? 'image/jpeg' : 'image/webp';

      const data = canvas.toDataURL(requestedType, QUALITY);
      // Browsers without WebP support return PNG, so read the real type from the result
      const type = data.substring(5, data.indexOf(';'));
      const base64 = data.split(',')[1] || '';
      const size = Math.round((base64.length * 3) / 4);

      resolve({
        dataUrl: data,
        contentType: type,
        fileName: fileName.replace(/\.[^.]+$/, '') + '.' + type.split('/')[1],
        size
      });
    };

    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });
}
