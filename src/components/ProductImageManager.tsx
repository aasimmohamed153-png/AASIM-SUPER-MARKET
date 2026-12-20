import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteStorageImageSafe,
  isFirebaseStorageUrl,
  uploadProductImage,
  validateImageFile,
  validateImageUrl,
} from '../lib/productImages';
import { ResilientImage } from './ResilientImage';

export type PrimaryImageSource = 'upload' | 'url';

export interface ProductImageValue {
  uploadedUrl: string;
  uploadedPath: string;
  externalUrl: string;
  primarySource: PrimaryImageSource;
}

export function createInitialImageValue(existingUrl?: string): ProductImageValue {
  const url = (existingUrl || '').trim();
  if (!url) {
    return {
      uploadedUrl: '',
      uploadedPath: '',
      externalUrl: '',
      primarySource: 'upload',
    };
  }
  if (isFirebaseStorageUrl(url)) {
    return {
      uploadedUrl: url,
      uploadedPath: '',
      externalUrl: '',
      primarySource: 'upload',
    };
  }
  return {
    uploadedUrl: '',
    uploadedPath: '',
    externalUrl: url,
    primarySource: 'url',
  };
}

export function resolvePrimaryImageUrl(value: ProductImageValue): string {
  const hasUpload = Boolean(value.uploadedUrl.trim());
  const urlCheck = validateImageUrl(value.externalUrl);
  const hasValidUrl = Boolean(value.externalUrl.trim()) && urlCheck.valid;

  if (value.primarySource === 'upload' && hasUpload) {
    return value.uploadedUrl.trim();
  }
  if (value.primarySource === 'url' && hasValidUrl) {
    return value.externalUrl.trim();
  }
  if (hasUpload) return value.uploadedUrl.trim();
  if (hasValidUrl) return value.externalUrl.trim();
  return '';
}

interface Props {
  value: ProductImageValue;
  onChange: (next: ProductImageValue) => void;
  productSlug: string;
  productLabel?: string;
  onUploadingChange?: (uploading: boolean) => void;
  initialStorageUrl?: string;
}

export function ProductImageManager({
  value,
  onChange,
  productSlug,
  productLabel = 'Product preview',
  onUploadingChange,
  initialStorageUrl = '',
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [previewLoadStatus, setPreviewLoadStatus] = useState<'idle' | 'loaded' | 'error'>('idle');

  const urlValidation = validateImageUrl(value.externalUrl);
  const hasUpload = Boolean(value.uploadedUrl.trim());
  const hasExternalUrl = Boolean(value.externalUrl.trim()) && urlValidation.valid;
  const bothPresent = hasUpload && hasExternalUrl;
  const activePreviewUrl = resolvePrimaryImageUrl(value);

  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [uploading, onUploadingChange]);

  const handleLoadStatus = useCallback((status: 'idle' | 'loaded' | 'error') => {
    setPreviewLoadStatus(status);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same file triggers onChange
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadSuccess(null);

    const validationError = validateImageFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    const previousSessionUpload = value.uploadedPath;
    setUploading(true);
    setProgress(0);

    try {
      const { promise } = uploadProductImage({
        file,
        productSlug: productSlug || productLabel || 'product',
        onProgress: (pct) => setProgress(pct),
      });
      const { url, path } = await promise;

      // Clean up a previously uploaded replacement from the current form session
      if (previousSessionUpload && previousSessionUpload !== path) {
        void deleteStorageImageSafe(previousSessionUpload);
      }

      onChange({
        ...value,
        uploadedUrl: url,
        uploadedPath: path,
        primarySource: 'upload',
      });
      setUploadSuccess('Image uploaded to Firebase Storage.');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveUploaded = () => {
    // Only delete immediately if it was newly uploaded in this unsaved session;
    // existing saved images are deleted on Save so Cancel never destroys live catalog media.
    if (value.uploadedPath && value.uploadedUrl !== initialStorageUrl) {
      void deleteStorageImageSafe(value.uploadedPath);
    }
    setUploadError(null);
    setUploadSuccess(null);
    setProgress(0);
    onChange({
      ...value,
      uploadedUrl: '',
      uploadedPath: '',
      primarySource: value.externalUrl.trim() ? 'url' : 'upload',
    });
  };

  const handleRemoveExternalUrl = () => {
    onChange({
      ...value,
      externalUrl: '',
      primarySource: value.uploadedUrl.trim() ? 'upload' : 'url',
    });
  };

  const handleRemoveAll = () => {
    if (value.uploadedPath && value.uploadedUrl !== initialStorageUrl) {
      void deleteStorageImageSafe(value.uploadedPath);
    }
    setUploadError(null);
    setUploadSuccess(null);
    setProgress(0);
    onChange({
      uploadedUrl: '',
      uploadedPath: '',
      externalUrl: '',
      primarySource: 'upload',
    });
  };

  return (
    <div className="bg-[#FAF8F3] border border-[#E4DFD2] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#063729]">
          <ImageIcon className="w-4 h-4" />
          <h3 className="text-xs font-semibold uppercase tracking-wide">Product Image</h3>
        </div>
        {(hasUpload || Boolean(value.externalUrl.trim())) && (
          <button
            type="button"
            onClick={handleRemoveAll}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B91C1C] hover:underline cursor-pointer"
          >
            <Trash2 className="w-3 h-3" /> Remove Image
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Live Preview */}
        <div className="md:col-span-4 space-y-2">
          <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-[#D8D1C2] bg-[#F2EEE4]">
            <ResilientImage
              src={activePreviewUrl}
              alt={productLabel}
              fallbackLabel={activePreviewUrl ? 'Unable to load image' : 'No image (placeholder)'}
              onLoadStatusChange={handleLoadStatus}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#666E6A]">
            <span>
              {activePreviewUrl
                ? previewLoadStatus === 'error'
                  ? 'Preview failed to load'
                  : `Active: ${
                      value.primarySource === 'upload' && hasUpload ? 'Uploaded file' : 'Image URL'
                    }`
                : 'Default placeholder shown'}
            </span>
          </div>
        </div>

        {/* Inputs */}
        <div className="md:col-span-8 space-y-4">
          {/* Option 1: File Upload */}
          <div className="bg-white border border-[#E4DFD2] rounded-lg p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#161918] flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#063729]" />
                1. Upload from device (JPG, PNG, WebP, GIF, AVIF · max 5 MB)
              </label>
              {hasUpload && (
                <button
                  type="button"
                  onClick={handleRemoveUploaded}
                  className="text-[11px] text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Clear upload
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#063729] text-white rounded-lg hover:bg-[#0B4F3B] disabled:opacity-50 cursor-pointer"
              >
                {hasUpload ? <RefreshCw className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                {uploading
                  ? `Uploading ${progress}%...`
                  : hasUpload
                  ? 'Replace Uploaded Image'
                  : 'Choose Image File'}
              </button>
              {hasUpload && !uploading && (
                <span className="text-[11px] text-[#063729] font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Ready to save
                </span>
              )}
            </div>

            {uploading && (
              <div className="w-full h-1.5 bg-[#EAE5D9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#063729] transition-all duration-150"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            )}

            {uploadError && (
              <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-2.5 py-1.5 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </p>
            )}

            {uploadSuccess && !uploading && !uploadError && (
              <p className="text-[11px] text-[#063729]">{uploadSuccess}</p>
            )}
          </div>

          {/* Option 2: Paste Image URL */}
          <div className="bg-white border border-[#E4DFD2] rounded-lg p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#161918] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#063729]" />
                2. Paste public image URL (HTTP / HTTPS)
              </label>
              {value.externalUrl.trim() && (
                <button
                  type="button"
                  onClick={handleRemoveExternalUrl}
                  className="text-[11px] text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Clear URL
                </button>
              )}
            </div>
            <input
              type="text"
              value={value.externalUrl}
              onChange={(e) => {
                const nextUrl = e.target.value;
                onChange({
                  ...value,
                  externalUrl: nextUrl,
                  primarySource: !value.uploadedUrl.trim() ? 'url' : value.primarySource,
                });
              }}
              placeholder="https://example.com/product-photo.jpg"
              className="w-full px-3 py-2 text-xs bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
            />
            {!urlValidation.valid && urlValidation.reason && (
              <p className="text-[11px] text-[#991B1B] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {urlValidation.reason}
              </p>
            )}
            {value.externalUrl.trim() &&
              urlValidation.valid &&
              previewLoadStatus === 'error' &&
              value.primarySource === 'url' && (
                <p className="text-[11px] text-[#92400E]">
                  Could not preview this URL. Double-check that the link points directly to a public image.
                </p>
              )}
          </div>

          {/* Primary Image Selector when BOTH options are provided */}
          {bothPresent && (
            <div className="bg-[#F2EEE4] border border-[#D8D1C2] rounded-lg p-3 space-y-2">
              <p className="text-[11px] font-semibold text-[#063729]">
                Both image options provided — choose primary image to display:
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'upload', label: 'Use Uploaded File' },
                    { id: 'url', label: 'Use Image URL' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ ...value, primarySource: opt.id })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      value.primarySource === opt.id
                        ? 'bg-[#063729] text-white border-[#063729]'
                        : 'bg-white text-[#063729] border-[#D8D1C2] hover:border-[#063729]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
