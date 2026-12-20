import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { storage } from './firebase';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return 'Unsupported file format. Please select a JPG, PNG, WebP, GIF, or AVIF image.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty. Please choose a valid image.';
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `Image is too large (${mb} MB). Maximum allowed size is 5 MB.`;
  }
  return null;
}

export function validateImageUrl(raw: string): { valid: boolean; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true };
  }
  if (trimmed.length > 1000) {
    return { valid: false, reason: 'Image URL must be 1000 characters or fewer.' };
  }
  // Allow existing bundled static asset paths so editing preset catalog products never breaks
  if (trimmed.startsWith('/src/assets/')) {
    return { valid: true };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, reason: 'Only public HTTP or HTTPS image URLs are allowed.' };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: 'Enter a valid image URL starting with https:// or http://.' };
  }
}

export function isFirebaseStorageUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('firebasestorage.app')
  );
}

export function formatStorageError(error: unknown): string {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'storage/unauthorized':
      return 'Upload denied. Ensure you are signed in as the verified store admin and Storage rules allow admin writes.';
    case 'storage/unauthenticated':
      return 'Please sign in as administrator before uploading images.';
    case 'storage/bucket-not-found':
      return 'Firebase Storage is not enabled yet for this project. Enable Storage in Firebase Console or paste a public image URL.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota exceeded. Try a smaller image or use an external image URL.';
    case 'storage/canceled':
      return 'Image upload was canceled.';
    case 'storage/retry-limit-exceeded':
      return 'Upload timed out due to network issues. Please check your connection and try again.';
    default: {
      const msg = error instanceof Error ? error.message : 'Unable to upload image right now.';
      return msg.includes('CORS') || msg.includes('network')
        ? 'Network error uploading to Firebase Storage. Verify Storage is enabled in Firebase Console or use an image URL.'
        : msg;
    }
  }
}

export function uploadProductImage(params: {
  file: File;
  productSlug: string;
  onProgress?: (pct: number) => void;
}): { task: UploadTask; promise: Promise<{ url: string; path: string }> } {
  const { file, productSlug, onProgress } = params;
  const safeSlug =
    productSlug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || 'product';
  const ext = MIME_TO_EXT[file.type] || 'jpg';
  const filePath = `products/${safeSlug}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const storageRef = ref(storage, filePath);

  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    cacheControl: 'public,max-age=31536000',
  });

  const promise = new Promise<{ url: string; path: string }>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress?.(pct);
        }
      },
      (error) => {
        reject(new Error(formatStorageError(error)));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, path: filePath });
        } catch (err) {
          reject(new Error(formatStorageError(err)));
        }
      }
    );
  });

  return { task, promise };
}

export async function deleteStorageImageSafe(urlOrPath: string): Promise<void> {
  if (!urlOrPath) return;
  const looksLikeStorage = urlOrPath.startsWith('products/') || isFirebaseStorageUrl(urlOrPath);
  if (!looksLikeStorage) return;
  try {
    const targetRef = ref(storage, urlOrPath);
    await deleteObject(targetRef);
  } catch {
    // Best-effort cleanup: ignore missing objects or permission restrictions on legacy URLs
  }
}
