import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_DIMENSION = 1024;

export interface PreparedImage {
  uri: string;
  base64: string;
  mimeType: 'image/jpeg';
}

/**
 * API-তে পাঠানোর আগে ছবিকে ছোট ও কম্প্রেস করে (দীর্ঘ দিক সর্বোচ্চ ১০২৪px, JPEG ৭০%)।
 */
export async function prepareImageForUpload(
  uri: string,
  width?: number,
  height?: number,
): Promise<PreparedImage> {
  const context = ImageManipulator.manipulate(uri);
  if (width && height) {
    if (width >= height && width > MAX_DIMENSION) context.resize({ width: MAX_DIMENSION });
    else if (height > width && height > MAX_DIMENSION) context.resize({ height: MAX_DIMENSION });
  } else {
    context.resize({ width: MAX_DIMENSION });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  if (!result.base64) {
    throw new Error('IMAGE_ENCODE_FAILED');
  }
  return { uri: result.uri, base64: result.base64, mimeType: 'image/jpeg' };
}

function plantsDirectory(): Directory {
  const dir = new Directory(Paths.document, 'plants');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** ক্যাশের ছবিকে স্থায়ী ডকুমেন্ট ফোল্ডারে কপি করে, যাতে অফলাইনেও দেখা যায়। */
export async function persistPlantImage(sourceUri: string): Promise<string> {
  const dest = new File(plantsDirectory(), `plant-${Date.now()}.jpg`);
  await new File(sourceUri).copy(dest);
  return dest.uri;
}

export function deletePlantImage(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // ছবি মুছতে না পারলে গাছ মোছা আটকাবে না
  }
}
