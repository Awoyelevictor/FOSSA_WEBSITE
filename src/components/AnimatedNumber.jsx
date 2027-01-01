import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function SlidingDigit({ digit, inView }) {
  const num = Number(digit);
  if (Number.isNaN(num)) {
    return <span className="inline-block">{digit}</span>;
  }
  return (
    <span className="relative inline-flex h-[1.15em] w-[0.65em] justify-center overflow-hidden tabular-nums leading-[1.15em]">
      <motion.span
        initial={{ y: '0%' }}
        animate={{ y: inView ? `-${num * 10}%` : '0%' }}
        transition={{
          type: 'spring',
          stiffness: 180,
          damping: 22,
          mass: 0.9,
        }}
        className="flex flex-col items-center will-change-transform"
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.15em] leading-[1.15em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * Animate UI–style sliding number counter.
 * Each digit smoothly rolls on a spring-animated vertical reel when visible.
 */
export function AnimatedNumber({ value, className = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(t);
  }, [inView]);

  const formatted = useMemo(() => {
    if (typeof value !== 'number' || Number.isNaN(value)) return '—';
    return value.toLocaleString();
  }, [value]);

  const chars = useMemo(() => formatted.split(''), [formatted]);

  return (
    <span
      ref={ref}
      aria-label={formatted}
      className={`inline-flex items-baseline justify-center tabular-nums ${className}`}
    >
      {chars.map((ch, idx) =>
        /\d/.test(ch) ? (
          <SlidingDigit key={`${idx}-${formatted.length}`} digit={ch} inView={ready} />
        ) : (
          <span key={`sep-${idx}`} className="inline-block">
            {ch}
          </span>
        )
      )}
    </span>
  );
}
