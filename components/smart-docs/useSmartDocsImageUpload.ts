'use client';

import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { prepareSmartDocsImage } from '@/lib/smart-docs-image';

export function useSmartDocsImageUpload(pendingUploads: Set<symbol>) {
  const activeUpload = useRef<symbol | null>(null);

  const cancelUpload = useCallback(() => {
    if (activeUpload.current) pendingUploads.delete(activeUpload.current);
    activeUpload.current = null;
  }, [pendingUploads]);

  useEffect(() => cancelUpload, [cancelUpload]);

  const uploadImage = async (file: File, maxDimension: number, apply: (image: string, isCurrent: () => boolean) => void | Promise<void>) => {
    cancelUpload();
    const upload = Symbol();
    activeUpload.current = upload;
    pendingUploads.add(upload);
    const isCurrent = () => activeUpload.current === upload;
    try {
      const image = await prepareSmartDocsImage(file, maxDimension);
      if (isCurrent()) await apply(image, isCurrent);
    } catch (error) {
      if (isCurrent()) {
        toast.error(error instanceof Error ? error.message : 'Could not open this image.');
      }
    } finally {
      if (isCurrent()) cancelUpload();
    }
  };

  return { uploadImage, cancelUpload };
}

export function smartDocsImagesReady(pendingUploads: Set<symbol>): boolean {
  if (!pendingUploads.size) return true;
  toast.info('Wait for the image upload to finish, then try again.');
  return false;
}
