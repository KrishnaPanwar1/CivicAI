import React, { useState, useRef, useCallback } from 'react';
import { Sliders } from 'lucide-react';
import { getMediaUrl } from '../../services/api';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
  aspectRatio?: string;
}

export default function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Before',
  afterLabel = 'After Resolution',
}: BeforeAfterSliderProps) {
  const [sliderPosition, setSliderPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    let pos = (x / rect.width) * 100;
    pos = Math.max(0, Math.min(100, pos));
    setSliderPosition(pos);
  }, []);

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseDown = () => {
    isDragging.current = true;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging.current) {
      handleMove(e.clientX);
    }
  };

  return (
    <div className="space-y-2 select-none">
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        className="relative aspect-video w-full rounded-2xl overflow-hidden cursor-ew-resize border border-gray-200 dark:border-navy-300 shadow-sm"
      >
        {/* After Image (Background) */}
        <img
          src={getMediaUrl(afterUrl)}
          alt={afterLabel}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Before Image (Clipped Overlay) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${sliderPosition}%` }}
        >
          <img
            src={getMediaUrl(beforeUrl)}
            alt={beforeLabel}
            className="absolute inset-0 w-full h-full object-cover max-w-none"
            style={{ width: containerRef.current ? `${containerRef.current.offsetWidth}px` : '100%' }}
          />
        </div>

        {/* Divider Line & Handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.5)] z-20"
          style={{ left: `${sliderPosition}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white dark:bg-navy-500 shadow-lg border border-gray-200 dark:border-navy-300 flex items-center justify-center text-navy dark:text-white cursor-pointer">
            <Sliders className="w-4 h-4 text-saffron" />
          </div>
        </div>

        {/* Floating Badges */}
        <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-black/60 text-white text-[11px] font-bold backdrop-blur">
          {beforeLabel}
        </span>
        <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-teal/90 text-white text-[11px] font-bold backdrop-blur">
          {afterLabel}
        </span>
      </div>

      <p className="text-[11px] text-gray-400 text-center">
        Drag slider left or right to compare before & after proof
      </p>
    </div>
  );
}
