import { escapeHtmlText } from '@helpers/escape-html-text';
import { Text } from '@vanguard/Text/Text';
import * as Diff from 'diff';
import React from 'react';

export enum DiffMethod {
  Chars = 'diffChars',
  Words = 'diffWords',
  WordsWithSpace = 'diffWordsWithSpace',
  Lines = 'diffLines',
  TrimmedLines = 'diffTrimmedLines',
  Sentences = 'diffSentences',
  CSS = 'diffCss',
}

export const useGetTextDifferences = (): ((
  originalValue: string,
  currentValue: string,
  color: string,
  diffMethod?: DiffMethod,
  maxDifferenceRatio?: number,
) => React.ReactNode) => {
  return (originalValue, currentValue, color, diffMethod = DiffMethod.Chars, maxDifferenceRatio) => {
    const diff = (Diff[diffMethod] as (a: string, b: string) => Diff.Change[])(originalValue, currentValue);

    // When too much of the text differs, highlighting nearly every word is noise rather than a
    // useful diff, so render the text plain instead of highlighted.
    if (maxDifferenceRatio !== undefined && originalValue.length > 0) {
      const differingLength = diff.reduce((total, part) => (part.removed ? total + part.value.length : total), 0);
      if (differingLength / originalValue.length > maxDifferenceRatio) {
        return (
          <div>
            <Text translate={false}>{escapeHtmlText(originalValue)}</Text>
          </div>
        );
      }
    }

    const words: React.ReactNode[] = [];

    // Every diff part is rendered as an inline Text so the segments flow together as one continuous
    // paragraph. Inline flow wraps naturally, word by word, regardless of the segment boundaries.
    diff.map((part: Diff.Change, index: number) => {
      if (part.removed) {
        words.push(
          <span key={index} style={{ backgroundColor: color }}>
            <Text translate={false} display="inline">
              {escapeHtmlText(part.value)}
            </Text>
          </span>,
        );
      } else if (part.added) {
        if (!part.value.trim()) {
          words.push(
            <Text translate={false} key={index} display="inline">
              {escapeHtmlText(part.value)}
            </Text>,
          );
        }
      } else {
        words.push(
          <Text translate={false} key={index} display="inline">
            {escapeHtmlText(part.value)}
          </Text>,
        );
      }
    });

    return <div>{words}</div>;
  };
};
