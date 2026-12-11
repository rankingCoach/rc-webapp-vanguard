import { expect, within } from 'storybook/test';
import { Tag } from '../Tag/Tag';
import { TagType } from '../Tag/TagType.enum';
import type { Story } from './_TagList.default';

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <Tag text="Organic" />
      <Tag text="Published" type={TagType.primary} />
      <Tag text="Remove me" hasDeleteBtn />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const organic = canvas.getByText('Organic');
    const published = canvas.getByText('Published');
    const removable = canvas.getByText('Remove me');

    await expect(organic.closest('[data-slot="tag"]')).toHaveStyle({ height: '22px', borderRadius: '999px' });
    await expect(published.closest('[data-slot="tag"]')).toHaveStyle({ padding: '0px 9px' });
    await expect(organic).toHaveStyle({ fontSize: '12px', lineHeight: '16px', fontWeight: '600' });
    await expect(removable.closest('[data-slot="tag"]')).toHaveStyle({ borderRadius: '8px' });
  },
};
