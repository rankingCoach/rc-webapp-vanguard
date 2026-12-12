import { TextIcon } from '@common/TextIcon/TextIcon';
import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { dFlex, gap1, mt2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { useState } from 'react';
import { animated, useSpring, useTransition } from 'react-spring';
import styles from './DashboardStepperCard.module.scss';

export interface DashboardStepperStep {
  id: string;
  title: string;
  description: string;
  buttonText: string;
  onClick: () => void;
  illustrationSrc?: string;
  hideCTA?: boolean;
  isLoading?: boolean;
}

export interface DashboardStepperCardProps {
  steps: readonly DashboardStepperStep[];
  padding?: number;
  showAllBenefits?: () => void;
  height?: number;
}

export const DashboardStepperCard = (props: DashboardStepperCardProps) => {
  const { steps, padding, showAllBenefits, height } = props;

  // Null until the user clicks a dot: until then the card shows whichever step currently sorts first, instead of the
  // one that happened to sort first on mount. The list keeps growing after mount — a step whose loader is still
  // running joins later, and the Ado step is pinned ahead of all of them — so a first step captured once would leave
  // the card showing step two with the first dot already rendered.
  const [stepIdPickedByUser, setStepIdPickedByUser] = useState<string | null>(null);
  // A picked step that later drops out of the list falls back to the first one, same as before it was picked.
  const step = steps.find((s) => s.id === stepIdPickedByUser) ?? steps[0];

  const windowWidth = useWindowResize();

  const inset = padding || (windowWidth <= breakpoints.tablet ? 32 : 40);
  const backgroundProps = useSpring({
    to: {
      opacity: 1,
      padding: inset,
      width: "100%",
      height: height ? height : 400,
    },
    from: {
      opacity: 1,
      padding: inset,
      width: "100%",
    },
    reset: true,
    delay: 50,
  });

  const transitions = useTransition(step ? [step] : [], {
    keys: (item) => item.id,
    from: { opacity: 0, transform: "translate3d(100%,0,0) rotate(45deg)" },
    enter: { opacity: 1, transform: "translate3d(0%,0,0) rotate(0deg)" },
    leave: { opacity: 0, transform: "translate3d(-100%,0,0) rotate(-45deg)" },
    config: { mass: 1, tension: 280, friction: 60 },
    update: { opacity: 1, transform: "translate3d(0%,0,0) rotate(0deg)" },
  });

  if (!step) return null;

  return (
    <animated.div style={backgroundProps} className={classNames(styles.container)}>
      <div className={classNames(dFlex, gap1)}>
        {steps.map((item) => (
          <div
            key={item.id}
            data-testid={`stepper-card-step-${item.id}`}
            className={classNames(styles.line, step.id === item.id && styles.active, item.isLoading && styles.loading)}
            onClick={() => !item.isLoading && setStepIdPickedByUser(item.id)}
          />
        ))}
      </div>

      <div>
        <div className={styles.textContainer}>
          <Text uppercase={true} color="var(--fn-fg-cta, var(--dl-accent))" fontWeight={FontWeights.bold}>
            {"Next Recommended Step"}
          </Text>

          <Render if={!!step.isLoading}>
            <Skeleton height={28} width={280} borderRadius={4} />
            <Skeleton height={60} width={"100%"} borderRadius={4} />
          </Render>

          <Render if={!step.isLoading}>
            <Text type={TextTypes.heading4} fontWeight={FontWeights.bold}>
              {step.title}
            </Text>
            <Text type={TextTypes.textHelp}>{step.description}</Text>
          </Render>

          <div className={dFlex}>
            <Render if={!step.isLoading && !step.hideCTA}>
              <Button size={ButtonSizes.extraLarge} onClick={step.onClick} className={mt2}>
                {step.buttonText}
              </Button>
            </Render>
          </div>
        </div>

        <div>
          {transitions((style, item) => {
            return (
              <animated.div style={style} className={styles.componentCard}>
                {item.illustrationSrc && <img src={item.illustrationSrc} alt={item.title} />}
              </animated.div>
            );
          })}
        </div>
      </div>

      <div className={styles.benefits} onClick={showAllBenefits} style={{ display: "none" }}>
        <TextIcon icon={IconNames.visibility} textColor="--fn-bg" iconColor="--fn-bg">
          {"See all benefits"}
        </TextIcon>
      </div>
    </animated.div>
  );
};
