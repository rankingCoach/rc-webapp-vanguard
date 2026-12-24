import { escapeHtmlText } from '@helpers/escape-html-text';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Divider } from '@vanguard/Divider/Divider';
import type { IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';
import { StatusBadge, type StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { Fragment, type ReactNode } from 'react';

import styles from './ScheduleDetailDrawer.module.scss';

interface ScheduleDetailAction {
  id: string;
  label: string;
  onClick: () => void;
  icon?: IconNames;
  disabled?: boolean;
  blockedHint?: ReactNode;
}

export interface ScheduleDetailDrawerProps {
  status: { tone: StatusBadgeStatus; label: string };
  kindLabel: string;
  task: string;
  actions?: readonly ScheduleDetailAction[];
  alert?: ReactNode;
  facts: readonly { id: string; label: string; value: ReactNode }[];
  runHistory: ReactNode;
  provenance?: { label: string; date: string; onOpen: () => void };
}

const factInk = 'var(--fn-fg-light, var(--vgk-role-fg-muted, GrayText))';
const provenanceInk = 'var(--fn-fg-lightest, var(--vgk-role-fg-muted, GrayText))';

export const ScheduleDetailDrawer = ({
  status, kindLabel, task, actions, alert, facts, runHistory, provenance,
}: ScheduleDetailDrawerProps) => (
  <div className={styles.drawer}>
    <div className={styles.header}>
      <div className={styles.headerBadges}>
        <StatusBadge status={status.tone} text={status.label} hideIcon variant="small" translate={false} />
        <StatusBadge status="neutral" text={kindLabel} hideIcon variant="small" translate={false} />
      </div>
      {actions && actions.length > 0 && (
        <div className={styles.actionRow}>
          {actions.map(({ id, label, icon, disabled, blockedHint, onClick }) => (
            <Popover key={id} message={blockedHint} position="top">
              <Button
                type={ButtonTypes.muted}
                size={ButtonSizes.medium}
                icon={icon}
                iconPosition="left"
                onClick={onClick}
                disabled={disabled || Boolean(blockedHint)}
                translate={false}
              >
                {label}
              </Button>
            </Popover>
          ))}
        </div>
      )}
    </div>

    <Text type={TextTypes.textCaption} color={factInk} translate={false} className={styles.taskText}>
      {escapeHtmlText(task)}
    </Text>

    {alert}

    <div className={styles.factRows}>
      {facts.map(({ id, label, value }, index) => (
        <Fragment key={id}>
          {index > 0 && <Divider />}
          <div className={styles.factRow}>
            <Text type={TextTypes.textCaption} color={factInk} className={styles.factLabel} translate={false}>
              {escapeHtmlText(label)}
            </Text>
            {typeof value === 'string' ? (
              <Text type={TextTypes.textCaption} translate={false}>{escapeHtmlText(value)}</Text>
            ) : value}
          </div>
        </Fragment>
      ))}
    </div>

    <Divider />

    {runHistory}

    {provenance && (
      <>
        <Divider />
        <div
          className={styles.provenanceRow}
          onClick={provenance.onOpen}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') provenance.onOpen();
          }}
        >
          <Text type={TextTypes.textCaption} color={provenanceInk} translate={false}>{escapeHtmlText(provenance.label)}</Text>
          <Text type={TextTypes.textCaption} color={provenanceInk} translate={false}>{escapeHtmlText(provenance.date)}</Text>
        </div>
      </>
    )}
  </div>
);
