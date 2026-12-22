import { userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, useLook, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { expect, waitFor, within } from 'storybook/test';
import type { TagProps } from '../Tag/Tag';
import { TagType } from '../Tag/TagType.enum';
import { TagList } from '../TagList';
import { mockDeleteCallback, type Story } from './_TagList.default';

const removable = { hasDeleteBtn: true, deleteBtnCallback: mockDeleteCallback };
const withIcon = { hasInnerElement: true, innerElement: <Icon forceSize={16}>{IconNames.info}</Icon> };
const extras: Record<string, Partial<TagProps>> = {
  plain: {},
  active: { active: true },
  'with a popover': { popoverMessage: 'More about this tag' },
  'with an icon': withIcon,
  'with its own colour': { textColor: '#9d294b' },
  removable,
  'active removable': { ...removable, active: true },
  'removable with a popover': { ...removable, popoverMessage: 'More about this tag' },
  'removable with an icon': { ...removable, ...withIcon },
};
const tags = [TagType.default, TagType.primary].flatMap((type) =>
  Object.entries(extras).map(([name, props]) => ({ ...props, type, id: `${type} ${name}`, text: `${type} ${name}` })),
);

/** The empty attribute keeps the classic tag: box, label, icon and delete button, at rest and hovered. */
export const DesignLanguage: Story = {
  beforeEach: useLook(''),
  render: () => (
    <div className="classic-tag-story">
      <style>{'.classic-tag-story * { transition: none !important; }'}</style>
      <TagList tags={tags} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = canvasElement.querySelector<HTMLElement>('[data-slot="tag-list"]')!;
    const icons = tags.filter(({ hasInnerElement }) => hasInnerElement).length;
    const removeButtons = tags.filter(({ hasDeleteBtn }) => hasDeleteBtn).length;
    // The icons load on demand, slowly on a busy machine.
    await waitFor(() => expect(list.querySelectorAll('svg')).toHaveLength(icons + removeButtons), { timeout: 10_000 });

    for (const { text } of tags) {
      const label = canvas.getByText(text);
      await expect(label.closest('[data-slot="tag"]'), text).toHaveStyle({
        height: '28px',
        padding: '6px 16px',
        columnGap: '8px',
        borderRadius: '8px',
        borderTopWidth: '0px',
      });
      await expect(label, text).toHaveStyle({ fontSize: '16px', lineHeight: '28px', fontWeight: '400' });
    }
    await expectClassicPaint(list, 'the list at rest');

    // Only the delete button and the popover react to the pointer.
    for (const { text, hasDeleteBtn } of tags.filter(
      ({ active, hasInnerElement, textColor }) => !active && !hasInnerElement && !textColor,
    )) {
      const tag = canvas.getByText(text).closest<HTMLElement>('[data-slot="tag"]')!;
      const target = hasDeleteBtn ? tag.querySelector<HTMLElement>('[data-slot="tag-delete"]')! : tag;
      await userEvent.hover(target);
      await expect(target.matches(':hover'), text).toBe(true);
      await expectClassicPaint(tag, `${text} hovered`);
      await userEvent.unhover(target);
    }
  },
};

export const DesignLanguageDark: Story = { ...DesignLanguage, globals: { theme: 'dark' } };

/** Without a host theme the tints and label colours of the design language showed most: Classic has none of its own. */
export const DesignLanguageHostless: Story = {
  ...DesignLanguage,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
};

export const DesignLanguageHostlessDark: Story = { ...DesignLanguageHostless, globals: { theme: 'dark' } };

/** Only the default look has the small outlined pill; a tag with a delete button keeps the classic box there too. */
export const DefaultLook: Story = {
  ...DesignLanguage,
  beforeEach: useLook('default'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const { text, hasDeleteBtn } of tags) {
      const label = canvas.getByText(text);
      const tag = label.closest('[data-slot="tag"]');
      if (hasDeleteBtn) {
        await expect(tag, text).toHaveStyle({
          height: '20px',
          padding: '6px 16px',
          borderRadius: '8px',
          borderTopWidth: '0px',
        });
        await expect(label, text).toHaveStyle({ fontSize: '14px', lineHeight: '20px', fontWeight: '400' });
        continue;
      }
      await expect(tag, text).toHaveStyle({
        minHeight: '22px',
        padding: '0px 8px',
        columnGap: '4px',
        borderRadius: '999px',
        borderTopWidth: '1px',
        borderTopStyle: 'solid',
      });
      await expect(label, text).toHaveStyle({ fontSize: '12px', lineHeight: '16px', fontWeight: '500' });
    }
    await expect(canvas.getByText('tag-default plain').closest('[data-slot="tag"]')).toHaveStyle({ height: '22px' });
  },
};

export const DefaultLookDark: Story = { ...DefaultLook, globals: { theme: 'dark' } };
