import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EditableCard, EditableCardProps } from './EditableCard';

// Vanguard 4.0 behaviour is the default (rc-wordpress renders it); rc-webapp selects its own through the props below.
const renderCard = (props: Partial<EditableCardProps> = {}) => {
  const { container } = render(
    <EditableCard title={'T'} editCallback={vi.fn()} {...props}>
      x
    </EditableCard>,
  );
  return {
    card: container.querySelector('[data-slot="editable-card"]') as HTMLElement,
    header: container.querySelector('[data-slot="editable-card-header"]') as HTMLElement,
    button: container.querySelector('[data-slot="button"]') as HTMLElement,
  };
};

const classCount = (el: Element) => el.classList.length;

describe('EditableCard props kept for rc-wordpress', () => {
  it('accepts className, editButtonFloatRight and padding (OnboardingSummary)', () => {
    const { card, header } = renderCard({ className: 'editableCard', editButtonFloatRight: true, padding: true });
    expect(card.classList.contains('editableCard')).toBe(true);
    expect(classCount(header)).toBe(classCount(renderCard().header) + 1);
    expect(classCount(card)).toBe(classCount(renderCard({ className: 'editableCard' }).card) + 1);
  });

  it('hoverable adds the hover class even without a container click', () => {
    const plain = renderCard({ hideEditButton: true }).card;
    const forced = renderCard({ hideEditButton: true, hoverable: true }).card;
    expect(classCount(forced)).toBe(classCount(plain) + 1);
  });
});

describe('EditableCard knob candidates, both values', () => {
  it('editButtonVariant: classic (default) is a default button, muted is a muted button', () => {
    const classic = renderCard().button;
    const muted = renderCard({ editButtonVariant: 'muted' }).button;
    expect(classic.className).toMatch(/buttonDefault/);
    expect(muted.className).toMatch(/buttonMuted/);
  });

  it('headerLayout: classic (default) adds no class, spread adds one', () => {
    expect(classCount(renderCard({ headerLayout: 'spread' }).header)).toBe(classCount(renderCard().header) + 1);
  });

  it('responsivePadding: off by default, adds one class when on', () => {
    expect(classCount(renderCard({ responsivePadding: true }).card)).toBe(classCount(renderCard().card) + 1);
  });

  it('hoverWhenEditable: no hover by default, hover when on and editable, none when the edit button is hidden', () => {
    expect(classCount(renderCard({ hoverWhenEditable: true }).card)).toBe(classCount(renderCard().card) + 1);
    expect(classCount(renderCard({ hoverWhenEditable: true, hideEditButton: true }).card)).toBe(
      classCount(renderCard({ hideEditButton: true }).card),
    );
  });

  it('the container click is the same in both modes', () => {
    const onEdit = vi.fn();
    renderCard({ editCallback: onEdit }).card.click();
    renderCard({
      editCallback: onEdit,
      editButtonVariant: 'muted',
      hoverWhenEditable: true,
      responsivePadding: true,
      headerLayout: 'spread',
    }).card.click();
    expect(onEdit).toHaveBeenCalledTimes(2);
  });
});
