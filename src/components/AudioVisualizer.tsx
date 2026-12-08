import React from 'react';

interface AudioVisualizerProps {
  active: boolean;
  variant?: 'bars' | 'ring';
  size?: 'xs' | 'sm';
  className?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  active,
  variant = 'bars',
  size = 'xs',
  className = '',
}) => {
  if (variant === 'ring') {
    const dim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5';
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex items-center justify-center shrink-0 ${dim} ${className}`}
      >
        {active && <span className="audio-pulse-ring" />}
        <span
          className={`relative rounded-full transition-colors ${
            size === 'sm' ? 'w-2 h-2' : 'w-1.5 h-1.5'
          } ${
            active
              ? 'bg-emerald-500 dark:bg-emerald-400'
              : 'bg-stone-400 dark:bg-zinc-600'
          }`}
        />
      </span>
    );
  }

  const heightCls = size === 'sm' ? 'h-3.5' : 'h-3';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end gap-[2px] shrink-0 ${heightCls} ${className}`}
    >
      {[0, 1, 2, 3].map((barIdx) => (
        <span
          key={barIdx}
          className={`w-[2px] rounded-full transition-all duration-200 ${
            active
              ? `audio-wave-bar audio-wave-bar-${barIdx + 1} bg-emerald-600 dark:bg-emerald-400`
              : 'h-[3px] bg-stone-400/75 dark:bg-zinc-600'
          }`}
        />
      ))}
    </span>
  );
};
