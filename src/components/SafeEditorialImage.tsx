import { useState } from 'react';
import { Shirt } from 'lucide-react';

interface SafeEditorialImageProps {
  src: string;
  alt: string;
  className?: string;
}

export default function SafeEditorialImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
}: SafeEditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full min-h-[160px] bg-[#101010] border border-[#242424] flex flex-col items-center justify-center p-4 text-center">
        <Shirt className="w-6 h-6 text-[#B6FF00] mb-2" />
        <p className="text-xs font-medium text-[#888888] max-w-[200px] truncate">{alt}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
