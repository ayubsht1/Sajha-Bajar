import { useState } from 'react';
import { Package } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export function ProductMedia({
  src,
  alt,
  className,
  imgClassName,
}: {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          'w-full h-full flex flex-col items-center justify-center bg-zinc-100 text-zinc-400 p-4 text-center',
          className
        )}
      >
        <Package className="w-7 h-7 stroke-[1.5] mb-1.5" />
        <span className="text-xs text-zinc-500 line-clamp-2 max-w-[16ch]">{alt}</span>
      </div>
    );
  }

  return (
    <div className={cn('w-full h-full bg-[#F4F4F5] overflow-hidden', className)}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn('w-full h-full object-cover object-center', imgClassName)}
      />
    </div>
  );
}
