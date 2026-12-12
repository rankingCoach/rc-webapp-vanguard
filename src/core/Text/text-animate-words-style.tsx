import { parseTextMarkup } from '@helpers/sanitize-html.tsx';
import { animated, useSpring } from '@react-spring/web';
import React from 'react';

type FadeUpTextAnimationProps = {
  duration?: number;
  delay?: number;
  animation: 'fade-up';
  initialDelay?: number;
};
export type TextAnimationProps = FadeUpTextAnimationProps;

// Separate component for animating each word
const AnimatedWord = ({
  children,
  delay,
  duration,
}: {
  children: React.ReactNode;
  delay: number;
  duration: number;
}) => {
  const props = useSpring({
    from: {
      opacity: 0,
      transform: 'translateY(20px)',
    },
    to: {
      opacity: 1,
      transform: 'translateY(0)',
    },
    config: { duration },
    delay,
  });

  return <animated.span style={{ marginRight: 4, ...props }}>{children}</animated.span>;
};

/**
 * Animates the words of a Text markup string. The string is parsed and cleaned once and split at spaces outside
 * elements, so entities decode once and an element stays whole (review 34 F1).
 */
export const applyWordAnimation = (text: React.ReactNode, animation?: TextAnimationProps) => {
  if (typeof text !== 'string' || !animation) {
    return text;
  }
  return animateWordNodes(parseTextMarkup(text).words(), animation);
};

/** Animates words that are already split and rendered (each ends with its space). */
export const animateWordNodes = (words: React.ReactNode[], animation: TextAnimationProps) => {
  const baseDuration = animation.duration ?? 300; // Duration in milliseconds
  const baseDelay = animation.delay ?? 75; // Initial delay in milliseconds
  const initialDelay = animation.initialDelay ?? 0; // Initial delay before the first word starts

  return (
    <>
      {words.map((word, index) => {
        // Include initialDelay in the delay calculation
        const delay =
          initialDelay + words.slice(0, index).reduce<number>((acc) => acc + baseDuration, baseDelay * index);
        return (
          <AnimatedWord key={index} delay={delay} duration={baseDuration}>
            {word}
          </AnimatedWord>
        );
      })}
    </>
  );
};
