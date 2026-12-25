import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Expand,
  Heart,
  ImagePlus,
  Pencil,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  VALIDATION_LIMITS,
  type DonationConfig,
} from '../types/workout';

interface DonateTabProps {
  config: DonationConfig | null;
  isAdmin: boolean;
  onSaveConfig: (
    data: Omit<DonationConfig, 'updatedBy' | 'updatedAt'>
  ) => Promise<void>;
}

const DEFAULT_GCASH_QR_IMAGE = '/assets/aistudio/image_32055bac.png';

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_HTTPS_URL_RE = /^https:\/\/[^\s]+$/;
const SAFE_LOCAL_IMAGE_RE = /^\/[a-zA-Z0-9_\-./]+\.(png|jpg|jpeg|webp)$/;

export function isSafeQrImageSrc(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > VALIDATION_LIMITS.MAX_GCASH_QR_LENGTH) {
    return false;
  }
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return true;
  }
  if (trimmed.length <= 500 && SAFE_HTTPS_URL_RE.test(trimmed)) {
    return true;
  }
  if (trimmed.length <= 200 && SAFE_LOCAL_IMAGE_RE.test(trimmed)) {
    return true;
  }
  return false;
}

async function compressQrImageFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP picture.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Picture file is too large (max 15 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to read the selected image.'));
      el.src = objectUrl;
    });

    const maxAttempts: Array<{ maxDim: number; quality: number; mime: string }> = [
      { maxDim: 640, quality: 0.9, mime: 'image/webp' },
      { maxDim: 640, quality: 0.78, mime: 'image/jpeg' },
      { maxDim: 520, quality: 0.72, mime: 'image/jpeg' },
      { maxDim: 420, quality: 0.62, mime: 'image/jpeg' },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Selected image has invalid dimensions.');
    }

    for (const attempt of maxAttempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(srcWidth, srcHeight));
      const targetWidth = Math.max(1, Math.round(srcWidth * scale));
      const targetHeight = Math.max(1, Math.round(srcHeight * scale));

      canvas.width = targetWidth;
      canvas.height = targetHeight;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (
        SAFE_DATA_IMAGE_RE.test(dataUrl) &&
        dataUrl.length <= VALIDATION_LIMITS.MAX_GCASH_QR_LENGTH - 5000
      ) {
        return dataUrl;
      }
    }

    throw new Error(
      'Compressed QR image still exceeds the storage limit. Please crop closer to the QR code.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const DonateTab: React.FC<DonateTabProps> = ({
  config,
  isAdmin,
  onSaveConfig,
}) => {
  const env = import.meta.env;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveConfig = useMemo(() => {
    return {
      headline: config?.headline || 'Support WTapp via GCash',
      message:
        config?.message ||
        'WTapp is free to use with private Google sync. Scan the GCash / InstaPay QR code to send a voluntary contribution that helps cover Firebase hosting and ongoing updates.',
      gcashAccountName:
        config?.gcashAccountName ?? (env.VITE_GCASH_ACCOUNT_NAME || ''),
      gcashNumber: config?.gcashNumber ?? (env.VITE_GCASH_NUMBER || ''),
      gcashQrImage:
        config?.gcashQrImage?.trim() ||
        env.VITE_GCASH_QR_IMAGE ||
        DEFAULT_GCASH_QR_IMAGE,
    };
  }, [config, env]);

  const safeQrSrc = isSafeQrImageSrc(effectiveConfig.gcashQrImage)
    ? effectiveConfig.gcashQrImage.trim()
    : DEFAULT_GCASH_QR_IMAGE;

  const [qrLoadError, setQrLoadError] = useState<boolean>(false);
  const [copiedNumber, setCopiedNumber] = useState<boolean>(false);
  const [qrZoomOpen, setQrZoomOpen] = useState<boolean>(false);

  // Admin GCash portal config modal state
  const [configModalOpen, setConfigModalOpen] = useState<boolean>(false);
  const [cfgHeadline, setCfgHeadline] = useState<string>('');
  const [cfgMessage, setCfgMessage] = useState<string>('');
  const [cfgAccountName, setCfgAccountName] = useState<string>('');
  const [cfgNumber, setCfgNumber] = useState<string>('');
  const [cfgQrImage, setCfgQrImage] = useState<string>('');
  const [cfgProcessingImage, setCfgProcessingImage] = useState<boolean>(false);
  const [cfgSaving, setCfgSaving] = useState<boolean>(false);
  const [cfgError, setCfgError] = useState<string | null>(null);

  const openConfigModal = (): void => {
    if (!isAdmin) return;
    setCfgHeadline(effectiveConfig.headline);
    setCfgMessage(effectiveConfig.message);
    setCfgAccountName(effectiveConfig.gcashAccountName);
    setCfgNumber(effectiveConfig.gcashNumber);
    setCfgQrImage(effectiveConfig.gcashQrImage);
    setCfgError(null);
    setConfigModalOpen(true);
  };

  const handleQrFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!isAdmin || !file) return;

    setCfgError(null);
    setCfgProcessingImage(true);
    try {
      const compressedDataUrl = await compressQrImageFile(file);
      setCfgQrImage(compressedDataUrl);
      setQrLoadError(false);
    } catch (err) {
      setCfgError(
        err instanceof Error ? err.message : 'Unable to process GCash QR picture.'
      );
    } finally {
      setCfgProcessingImage(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!isAdmin) return;
    setCfgError(null);

    const headline = cfgHeadline.trim();
    const message = cfgMessage.trim();
    const gcashAccountName = cfgAccountName.trim();
    const gcashNumber = cfgNumber.trim();
    const gcashQrImage = cfgQrImage.trim();

    if (
      !headline ||
      headline.length > VALIDATION_LIMITS.MAX_DONATION_HEADLINE_LENGTH
    ) {
      setCfgError(
        `Headline must be 1–${VALIDATION_LIMITS.MAX_DONATION_HEADLINE_LENGTH} characters.`
      );
      return;
    }
    if (message.length > VALIDATION_LIMITS.MAX_DONATION_MESSAGE_LENGTH) {
      setCfgError(
        `Message cannot exceed ${VALIDATION_LIMITS.MAX_DONATION_MESSAGE_LENGTH} characters.`
      );
      return;
    }
    if (
      gcashAccountName.length > VALIDATION_LIMITS.MAX_GCASH_ACCOUNT_NAME_LENGTH
    ) {
      setCfgError(
        `GCash account name cannot exceed ${VALIDATION_LIMITS.MAX_GCASH_ACCOUNT_NAME_LENGTH} characters.`
      );
      return;
    }
    if (gcashNumber.length > VALIDATION_LIMITS.MAX_GCASH_NUMBER_LENGTH) {
      setCfgError(
        `GCash number cannot exceed ${VALIDATION_LIMITS.MAX_GCASH_NUMBER_LENGTH} characters.`
      );
      return;
    }
    if (gcashQrImage && !isSafeQrImageSrc(gcashQrImage)) {
      setCfgError(
        'GCash QR picture must be an uploaded PNG/JPG/WebP image, a valid https:// URL, or a local /assets/... path.'
      );
      return;
    }

    setCfgSaving(true);
    try {
      await onSaveConfig({
        headline,
        message,
        gcashAccountName,
        gcashNumber,
        gcashQrImage,
      });
      setQrLoadError(false);
      setConfigModalOpen(false);
    } catch (err) {
      setCfgError(
        err instanceof Error ? err.message : 'Unable to save GCash portal settings.'
      );
    } finally {
      setCfgSaving(false);
    }
  };

  const handleCopyNumber = async (): Promise<void> => {
    const val = effectiveConfig.gcashNumber.trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedNumber(true);
      window.setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      // Clipboard blocked in unsupported browser context
    }
  };

  const canDirectDownloadQr =
    safeQrSrc.startsWith('data:image/') || safeQrSrc.startsWith('/');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            GCash Donations
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-0.5">
            Scan the GCash QR code to help keep WTapp fast, ad-free, and maintained
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openConfigModal}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-4 py-2 text-sm font-semibold text-zinc-900 dark:text-[#EDF1F7] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Pencil className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1]" />
            Configure GCash QR
          </button>
        )}
      </div>

      {/* Main Support Card */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#222833] bg-white dark:bg-[#101318] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Appeal, Instructions & Optional Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900/5 dark:bg-[#1B2029] text-zinc-800 dark:text-[#CBD5E1] border border-zinc-200 dark:border-[#2C3442] shrink-0">
                <Heart className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white">
                  {effectiveConfig.headline}
                </h2>
                <p className="text-sm text-zinc-600 dark:text-[#8E98A8] mt-2 leading-relaxed">
                  {effectiveConfig.message}
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-zinc-100 dark:border-[#1D222C] space-y-3">
              <h3 className="text-xs font-semibold text-zinc-700 dark:text-[#CBD5E1]">
                How to send via GCash
              </h3>
              <ol className="space-y-2 text-sm text-zinc-600 dark:text-[#8E98A8]">
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] tabular-nums shrink-0">
                    01.
                  </span>
                  <span>
                    Open the GCash app and tap <strong className="font-semibold text-zinc-900 dark:text-[#EDF1F7]">QR</strong>.
                  </span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] tabular-nums shrink-0">
                    02.
                  </span>
                  <span>
                    Scan the QR code directly, or tap <strong className="font-semibold text-zinc-900 dark:text-[#EDF1F7]">Save QR</strong> and upload it from your gallery.
                  </span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#E2E8F0] tabular-nums shrink-0">
                    03.
                  </span>
                  <span>
                    Enter any voluntary amount in PHP and confirm inside GCash.
                  </span>
                </li>
              </ol>
            </div>

            {(effectiveConfig.gcashAccountName.trim() ||
              effectiveConfig.gcashNumber.trim()) && (
              <div className="pt-5 border-t border-zinc-100 dark:border-[#1D222C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  {effectiveConfig.gcashAccountName.trim() && (
                    <p className="text-xs font-semibold text-zinc-950 dark:text-[#EDF1F7] truncate">
                      {effectiveConfig.gcashAccountName}
                    </p>
                  )}
                  {effectiveConfig.gcashNumber.trim() && (
                    <p className="font-mono text-sm font-semibold tabular-nums text-zinc-800 dark:text-[#CBD5E1] mt-0.5">
                      {effectiveConfig.gcashNumber}
                    </p>
                  )}
                </div>

                {effectiveConfig.gcashNumber.trim() && (
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-4 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedNumber ? (
                      <Check className="h-3.5 w-3.5 text-zinc-950 dark:text-white" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedNumber ? 'Copied' : 'Copy Number'}
                  </button>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-zinc-100 dark:border-[#1D222C] flex items-start gap-2.5 text-xs text-zinc-500 dark:text-[#8E98A8]">
              <ShieldCheck className="h-4 w-4 text-zinc-700 dark:text-[#CBD5E1] shrink-0 mt-0.5" />
              <span>
                Transfers happen directly inside your GCash or InstaPay app. WTapp never collects card numbers or banking credentials.
              </span>
            </div>
          </div>

          {/* Right Column: High-Contrast Scannable QR Display */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-2xl bg-[#F6F8FA] dark:bg-[#090B0F] border border-zinc-200 dark:border-[#222833] p-6 sm:p-8 gap-5">
            {!qrLoadError ? (
              <button
                type="button"
                onClick={() => setQrZoomOpen(true)}
                aria-label="Enlarge GCash QR picture"
                className="rounded-2xl bg-white p-4 border border-zinc-200 shadow-sm hover:shadow-md transition-shadow"
              >
                <img
                  src={safeQrSrc}
                  alt="GCash QR Code for WTapp donations"
                  referrerPolicy="no-referrer"
                  onError={() => setQrLoadError(true)}
                  className="w-60 h-60 sm:w-72 sm:h-72 object-contain rounded-lg"
                />
              </button>
            ) : (
              <div className="w-60 h-60 sm:w-72 sm:h-72 rounded-2xl border border-dashed border-zinc-300 dark:border-[#2C3442] flex flex-col items-center justify-center gap-2 text-center p-4">
                <QrCode className="h-8 w-8 text-zinc-400" />
                <p className="text-xs text-zinc-500 dark:text-[#8E98A8]">
                  Unable to load GCash QR picture.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {!qrLoadError && (
                <button
                  type="button"
                  onClick={() => setQrZoomOpen(true)}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-4 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors whitespace-nowrap"
                >
                  <Expand className="h-4 w-4" />
                  Enlarge QR
                </button>
              )}

              {canDirectDownloadQr && !qrLoadError && (
                <a
                  href={safeQrSrc}
                  download="wtapp-gcash-qr.png"
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] px-4 text-xs font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white transition-colors whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  Save QR
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Enlarged QR Preview Modal */}
      {qrZoomOpen && !qrLoadError && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged GCash QR Code"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-[#2A313E] bg-white dark:bg-[#101318] p-5 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                GCash QR Code
              </span>
              <button
                type="button"
                onClick={() => setQrZoomOpen(false)}
                aria-label="Close enlarged QR code"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-white p-4 border border-zinc-200 flex items-center justify-center">
              <img
                src={safeQrSrc}
                alt="GCash QR Code enlarged"
                referrerPolicy="no-referrer"
                className="w-full max-w-[340px] max-h-[60vh] object-contain"
              />
            </div>

            {(effectiveConfig.gcashAccountName.trim() ||
              effectiveConfig.gcashNumber.trim()) && (
              <div className="text-xs text-zinc-600 dark:text-[#CBD5E1] space-y-0.5">
                {effectiveConfig.gcashAccountName.trim() && (
                  <p className="font-semibold text-zinc-950 dark:text-white">
                    {effectiveConfig.gcashAccountName}
                  </p>
                )}
                {effectiveConfig.gcashNumber.trim() && (
                  <p className="font-mono tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
                    {effectiveConfig.gcashNumber}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin GCash QR Configuration Modal */}
      {isAdmin && configModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="donate-config-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-[#2A313E] bg-white dark:bg-[#101318] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2
                id="donate-config-title"
                className="font-display text-lg font-semibold text-zinc-950 dark:text-white"
              >
                Configure GCash QR Portal
              </h2>
              <button
                type="button"
                onClick={() => setConfigModalOpen(false)}
                aria-label="Close portal settings"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-[#8E98A8] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1]">
                  GCash QR Picture (PNG, JPG, or WebP)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleQrFileSelected}
                  className="hidden"
                />

                {isSafeQrImageSrc(cfgQrImage) ? (
                  <div className="rounded-xl border border-zinc-200 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] p-4 flex flex-col sm:flex-row items-center gap-4">
                    <div className="rounded-xl bg-white p-2 border border-zinc-200 shrink-0">
                      <img
                        src={cfgQrImage.trim()}
                        alt="Uploaded GCash QR preview"
                        referrerPolicy="no-referrer"
                        className="h-28 w-28 object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                      <p className="text-xs font-medium text-zinc-700 dark:text-[#E2E8F0]">
                        {cfgQrImage.startsWith('data:image/')
                          ? 'Uploaded QR picture ready'
                          : 'QR picture asset active'}
                      </p>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                        <button
                          type="button"
                          disabled={cfgProcessingImage}
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-white dark:bg-[#101318] px-3 text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {cfgProcessingImage ? 'Processing...' : 'Replace Picture'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCfgQrImage(DEFAULT_GCASH_QR_IMAGE)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-[#2C3442] px-3 text-xs font-semibold text-zinc-600 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Reset Default
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cfgProcessingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[112px] rounded-xl border-2 border-dashed border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] hover:border-zinc-500 dark:hover:border-slate-400 px-4 py-5 flex flex-col items-center justify-center gap-2 text-center transition-colors"
                  >
                    <ImagePlus className="h-6 w-6 text-zinc-700 dark:text-[#CBD5E1]" />
                    <span className="text-xs font-semibold text-zinc-800 dark:text-[#E2E8F0]">
                      {cfgProcessingImage
                        ? 'Optimizing GCash QR picture...'
                        : 'Click to upload GCash QR picture'}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-[#8E98A8]">
                      Automatically resized & compressed for fast loading
                    </span>
                  </button>
                )}

                <div>
                  <label
                    htmlFor="cfg-qr-url"
                    className="block text-[11px] font-medium text-zinc-500 dark:text-[#8E98A8] mb-1"
                  >
                    Or paste an HTTPS / local QR image path (optional)
                  </label>
                  <input
                    id="cfg-qr-url"
                    type="text"
                    value={cfgQrImage.startsWith('data:image/') ? '' : cfgQrImage}
                    onChange={(e) => setCfgQrImage(e.target.value)}
                    placeholder={DEFAULT_GCASH_QR_IMAGE}
                    className="w-full min-h-[40px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3 py-2 text-xs text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cfg-account-name"
                    className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5"
                  >
                    GCash Account Name (optional)
                  </label>
                  <input
                    id="cfg-account-name"
                    type="text"
                    value={cfgAccountName}
                    onChange={(e) => setCfgAccountName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.MAX_GCASH_ACCOUNT_NAME_LENGTH}
                    placeholder="e.g., Juan D."
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cfg-number"
                    className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5"
                  >
                    GCash Number (optional)
                  </label>
                  <input
                    id="cfg-number"
                    type="text"
                    value={cfgNumber}
                    onChange={(e) => setCfgNumber(e.target.value)}
                    maxLength={VALIDATION_LIMITS.MAX_GCASH_NUMBER_LENGTH}
                    placeholder="e.g., 0917 123 4567"
                    className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm font-mono text-zinc-950 dark:text-[#EDF1F7] placeholder:text-zinc-400 dark:placeholder:text-[#636D7E] focus:outline-none focus:ring-2 focus:ring-slate-400"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cfg-headline"
                  className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5"
                >
                  Headline
                </label>
                <input
                  id="cfg-headline"
                  type="text"
                  value={cfgHeadline}
                  onChange={(e) => setCfgHeadline(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MAX_DONATION_HEADLINE_LENGTH}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="cfg-message"
                  className="block text-xs font-medium text-zinc-700 dark:text-[#CBD5E1] mb-1.5"
                >
                  Support Message
                </label>
                <textarea
                  id="cfg-message"
                  rows={3}
                  value={cfgMessage}
                  onChange={(e) => setCfgMessage(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MAX_DONATION_MESSAGE_LENGTH}
                  className="w-full rounded-xl border border-zinc-300 dark:border-[#2C3442] bg-[#F6F8FA] dark:bg-[#090B0F] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-[#EDF1F7] focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>

              {cfgError && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {cfgError}
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-[#2C3442] text-sm font-medium text-zinc-700 dark:text-[#CBD5E1] hover:bg-zinc-100 dark:hover:bg-[#161B24] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={cfgSaving || cfgProcessingImage}
                  className="min-h-[44px] px-5 rounded-xl bg-[#181C24] dark:bg-[#D5DCE6] text-sm font-semibold text-white dark:text-[#080A0E] hover:bg-[#272E3A] dark:hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {cfgSaving ? 'Saving...' : 'Save GCash Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
