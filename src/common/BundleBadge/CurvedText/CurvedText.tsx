import styles from './CurvedText.module.scss';
import { translationService } from '@services/translation.service';
import { TextReplacements } from '@vanguard/Text/Text';
import React, { useLayoutEffect, useRef, useState } from 'react';

export type CurvedTextProps = {
  radius: number;
  text: string;
  replacements?: TextReplacements;
  className?: string;
  orientation?: 'top' | 'bottom';
  maxFontSize?: number;
};

export const CurvedText = (props: CurvedTextProps) => {
  const { radius, text, orientation = 'top', className = '', replacements, maxFontSize = 24 } = props;
  const pathId = `curve-${Math.random().toString(36).slice(2)}`;
  const diameter = radius * 2;
  const sweepFlag = orientation === 'top' ? '1' : '0';
  const arcLength = Math.PI * radius;

  const measureRef = useRef<SVGTextElement | null>(null);
  const [fontSize, setFontSize] = useState(maxFontSize);

  useLayoutEffect(() => {
    if (!measureRef.current) return;

    const measurer = measureRef.current;
    const bbox = measurer.getBBox();
    const textLength = bbox.width;

    if (textLength > arcLength) {
      const ratio = arcLength / textLength;
      const newFontSize = Math.max(10, Math.floor(maxFontSize * ratio));
      setFontSize(newFontSize);
    }
  }, [text, radius]);

  return (
    <>
      {/* hidden measurer */}
      <svg width="0" height="0" style={{ position: 'absolute', visibility: 'hidden' }}>
        <text ref={measureRef} style={{ fontSize }}>
          {text}
        </text>
      </svg>

      <svg width={diameter} height={diameter} className={className} style={{ position: 'absolute' }}>
        <defs>
          <path id={pathId} d={`M 0,${radius} a ${radius},${radius} 0 0,${sweepFlag} ${diameter},0`} />
        </defs>

        <text
          textAnchor="middle"
          fontWeight={orientation === 'top' ? '700' : '400'}
          className={styles.bundleCurvedText}
          fill="#ffffff"
          style={{ fontSize }}
        >
          <textPath href={`#${pathId}`} startOffset="50%">
            {translationService.get(text, replacements).value}
          </textPath>
        </text>
      </svg>
    </>
  );
};
