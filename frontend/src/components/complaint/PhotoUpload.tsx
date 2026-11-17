import { useState } from 'react';
import imageCompression from 'browser-image-compression';
import { Camera, UploadCloud, X, Loader2 } from 'lucide-react';
import api, { getMediaUrl } from '../../services/api';

export interface UploadedMediaItem {
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  media_type: string;
  image_hash?: string;
  exif_latitude?: number | null;
  exif_longitude?: number | null;
  previewUrl?: string;
}

interface PhotoUploadProps {
  maxPhotos?: number;
  mediaList: UploadedMediaItem[];
  onChange: (mediaList: UploadedMediaItem[]) => void;
  onExifGpsFound?: (lat: number, lon: number) => void;
}

export default function PhotoUpload({
  maxPhotos = 4,
  mediaList,
  onChange,
  onExifGpsFound,
}: PhotoUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const remainingSlots = maxPhotos - mediaList.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`Maximum of ${maxPhotos} photos allowed.`);
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    setIsUploading(true);

    const newUploaded: UploadedMediaItem[] = [];

    for (const rawFile of filesToUpload) {
      try {
        // 1. Client-side compression
        const options = {
          maxSizeMB: 1.5,
          maxWidthOrHeight: 1920,
          useWebWorker: true,
        };
        const compressedBlob = await imageCompression(rawFile, options);

        // 2. Prepare multipart upload
        const formData = new FormData();
        formData.append('file', compressedBlob, rawFile.name);

        const { data } = await api.post('/files/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        const previewUrl = URL.createObjectURL(compressedBlob);
        const mediaItem: UploadedMediaItem = {
          ...data,
          previewUrl,
        };

        newUploaded.push(mediaItem);

        // Notify parent if EXIF GPS coordinates were present
        if (data.exif_latitude != null && data.exif_longitude != null && onExifGpsFound) {
          onExifGpsFound(data.exif_latitude, data.exif_longitude);
        }
      } catch (err: unknown) {
        console.error('Photo upload failed:', err);
        setErrorMsg('Failed to process or upload one of the photos.');
      }
    }

    onChange([...mediaList, ...newUploaded]);
    setIsUploading(false);
  };

  const handleRemove = (index: number) => {
    const updated = [...mediaList];
    updated.splice(index, 1);
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      {/* Photo Previews Grid */}
      {mediaList.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {mediaList.map((m, idx) => (
            <div
              key={idx}
              className="relative aspect-square rounded-2xl overflow-hidden border border-gray-200 dark:border-navy-300 group bg-gray-100 dark:bg-navy-400"
            >
              <img
                src={m.previewUrl || getMediaUrl(m.file_path)}
                alt={m.file_name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 hover:bg-black text-white transition opacity-90 group-hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              {idx === 0 && (
                <span className="absolute bottom-2 left-2 bg-saffron text-navy font-semibold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                  Primary
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload Zone (if under limit) */}
      {mediaList.length < maxPhotos && (
        <div className="border-2 border-dashed border-gray-300 dark:border-navy-300 rounded-2xl p-6 text-center hover:border-saffron transition-colors bg-white/50 dark:bg-navy-400/50">
          <input
            type="file"
            id="photo-upload-input"
            accept="image/*"
            multiple
            disabled={isUploading}
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />
          <input
            type="file"
            id="camera-capture-input"
            accept="image/*"
            capture="environment"
            disabled={isUploading}
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            {isUploading ? (
              <div className="flex flex-col items-center">
                <Loader2 className="w-8 h-8 text-saffron animate-spin" />
                <span className="mt-2 text-xs text-navy-300 dark:text-gray-400">
                  Compressing and stripping EXIF...
                </span>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-saffron/10 flex items-center justify-center text-saffron">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <label
                    htmlFor="photo-upload-input"
                    className="font-semibold text-sm text-saffron hover:underline cursor-pointer"
                  >
                    Click to browse
                  </label>{' '}
                  <span className="text-xs text-navy-300 dark:text-gray-400">
                    or drag & drop ({mediaList.length}/{maxPhotos})
                  </span>
                </div>
                <div className="flex gap-2 pt-1">
                  <label
                    htmlFor="camera-capture-input"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-navy-300 text-xs font-medium cursor-pointer text-navy dark:text-white transition"
                  >
                    <Camera className="w-3.5 h-3.5 text-saffron" />
                    <span>Take Photo</span>
                  </label>
                </div>
                <p className="text-[11px] text-gray-400">
                  JPEG, PNG, WebP up to 8 MB. Automatically compressed & EXIF stripped.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-coral font-medium">{errorMsg}</p>
      )}
    </div>
  );
}
