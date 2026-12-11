import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

import React from 'react';
import styles from './AutomatedRepliesTutorial.module.scss';

import { classNames } from '@helpers/classNames';
import { dFlex, dFlexMobileColumn, gap2, mb1, mb2, mt1, w100 } from '@globalStyles';

export interface AutomatedRepliesTutorialProps {
  theme?: 'cards' | 'default';
  animationSources?: { accelerate?: string; customise?: string; context?: string };
}

export const AutomatedRepliesTutorial = (props: AutomatedRepliesTutorialProps) => {
  const { theme = 'default', animationSources = {} } = props;

  const elements: { title: string; subtitle: string; description: string; gif?: string }[] = [
    {
      title: 'AI Auto-Reply Respond quickly',
      subtitle: 'Automated review management',
      description:
        'Don’t leave your customers hanging. Thank them and make them feel heard and appreciated with AI auto-replies. Save yourself valuable time, while showing a commitment to customer care.',
      gif: animationSources.accelerate,
    },
    {
      title: 'Quick & easy Customise your AI',
      subtitle: 'Quick & easy setup',
      description:
        'Set your tone of voice and preferences to get perfectly pitched replies that suit your brand and style.',
      gif: animationSources.customise,
    },
    {
      title: 'Adapts to context Your AI Assistant gets it',
      subtitle: 'Adaptive AI Assistant',
      description:
        'Don’t worry, your AI Assistant can read the room. It understands the feelings and context of each review and replies accordingly, delivering personalised responses for any type of feedback.',
      gif: animationSources.context,
    },
  ];

  return (
    <ComponentContainer className={classNames(styles.tutorialContainer, styles[theme])}>
      {elements.map((element, index) => (
        <div key={index} className={classNames(styles.tutorialCard, styles[`card${index + 1}`])}>
          <img src={element.gif} alt={element.title} className={classNames(w100, styles.cardAnimation, mb2)} />
          <div className={classNames(styles.tutorialCardDetails)}>
            <Text type={TextTypes.textCaption} color={'--fn-fg-lightest'}>
              {element.subtitle}
            </Text>
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} className={classNames(mt1, mb1)}>
              {element.title}
            </Text>
            <Text>{element.description}</Text>
          </div>
        </div>
      ))}
    </ComponentContainer>
  );
};
