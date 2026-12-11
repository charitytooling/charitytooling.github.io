// A charity's logo for its receipts (to-do card #17): the picture an admin
// picks, turned into the one kind of file a receipt can carry.
//
// The receipt PDF is drawn by hand and holds a JPEG as it is, so whatever is
// picked, a PNG or a JPEG of any size, becomes one small JPEG here, in the
// browser, before anything is uploaded: no larger than 800 by 240 dots (four
// to the point of the box it is printed in, 200 by 60 points), on white,
// since a PNG's see-through parts would otherwise come out black.
//
// The function that makes the receipt checks the file again when it reads it
// (`readLogo` in supabase/functions/_shared/pdf.ts), and the bucket takes
// only JPEGs of up to 512 KB.

// What may be picked.
export const LOGO_PICK_TYPES = ['image/png', 'image/jpeg'];
export const LOGO_PICK_MAX_BYTES = 10 * 1024 * 1024;
// What is kept: the bucket's own limit.
export const LOGO_MAX_BYTES = 524288;
const BOX_WIDTH = 800;
const BOX_HEIGHT = 240;

// A picture that cannot be a logo, in words for the person who picked it.
export class LogoRefused extends Error {}

function load(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new LogoRefused('That file could not be read as a picture. Choose a PNG or a JPEG.'));
    };
    img.src = url;
  });
}

// `source` drawn on white, at this size.
function paint(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new LogoRefused('This browser could not prepare the picture. Try another browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

const asJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

// The size a picture of `width` by `height` dots is kept at: as large as
// fits the box, in its own shape, and never larger than it came.
export function logoSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, BOX_WIDTH / width, BOX_HEIGHT / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// The picked file as the JPEG to upload. Refuses, in plain words, a file
// that is not a PNG or JPEG, one over 10 MB, and one that will not open.
export async function logoJpegFrom(file: File): Promise<Blob> {
  if (!LOGO_PICK_TYPES.includes(file.type)) {
    throw new LogoRefused('A logo is a PNG or a JPEG picture. Choose one of those.');
  }
  if (file.size > LOGO_PICK_MAX_BYTES) {
    throw new LogoRefused('That picture is larger than 10 MB. Choose a smaller one.');
  }
  const img = await load(file);
  const from = { width: img.naturalWidth, height: img.naturalHeight };
  if (!from.width || !from.height) {
    throw new LogoRefused('That file could not be read as a picture. Choose a PNG or a JPEG.');
  }
  const to = logoSize(from.width, from.height);
  // A large picture is brought down in steps (to four times the size, then
  // twice, then the size itself), which keeps thin lines from breaking up.
  let source: CanvasImageSource = img;
  let times = from.width / to.width;
  for (const step of [4, 2, 1]) {
    if (step !== 1 && times <= step) continue;
    source = paint(source, to.width * step, to.height * step);
    times = step;
  }
  const canvas = source as HTMLCanvasElement;
  for (const quality of [0.92, 0.8, 0.65]) {
    const blob = await asJpeg(canvas, quality);
    if (blob && blob.size > 0 && blob.size <= LOGO_MAX_BYTES) return blob;
  }
  throw new LogoRefused('That picture could not be made small enough for a receipt. Try a simpler one.');
}
