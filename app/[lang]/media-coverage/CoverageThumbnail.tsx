'use client';

import Image from 'next/image';
import { useState } from 'react';

type Props = {
  src: string;
  isVideo: boolean;
  orientation: 'landscape' | 'portrait';
};

export default function CoverageThumbnail({ src, isVideo, orientation }: Props) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const portrait = orientation === 'portrait';

  return (
    <div className={`relative isolate grid w-full shrink-0 place-items-center overflow-hidden bg-muted ${portrait ? 'aspect-[3/4]' : 'aspect-[1.9]'}`}>
      {status === 'loaded' && (
        <div className="absolute inset-0 bg-zinc-950" aria-hidden="true">
          <div
            className="absolute -inset-5 bg-cover bg-center opacity-55 blur-xl"
            style={{ backgroundImage: `url("${src}")` }}
          />
        </div>
      )}
      {!isVideo && status !== 'loaded' && (
        <i className="fa-solid fa-newspaper text-3xl text-muted-foreground/60" aria-hidden="true" />
      )}
      {status !== 'failed' && (
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          sizes={portrait
            ? '(max-width: 639px) 46vw, 272px'
            : '(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 410px'}
          className="object-contain"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('failed')}
        />
      )}
      {isVideo && (
        <span className={status === 'loaded' ? 'absolute end-3 bottom-3' : 'absolute inset-0 grid place-items-center'} aria-hidden="true">
          <span className="grid size-9 place-items-center rounded-full bg-black/75 ps-0.5 text-xs text-white">
            <i className="fa-solid fa-play" />
          </span>
        </span>
      )}
    </div>
  );
}
