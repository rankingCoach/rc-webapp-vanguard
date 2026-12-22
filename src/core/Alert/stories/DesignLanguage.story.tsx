import { expect, within } from 'storybook/test';
import { Alert } from '../Alert';
import { type Story, testMessages } from './_Alert.default';

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};
const useLook = (look: string) => () => {
  const previous = document.body.getAttribute(attribute);
  setLook(look);
  return () => setLook(previous);
};
const types = ['danger', 'warn', 'info', 'success'] as const;

/** The empty attribute keeps the classic alert: every painted property of the box, its icon slot and its text. */
export const DesignLanguage: Story = {
  beforeEach: useLook(''),
  render: () => (
    <>
      {types.map((type) => (
        <Alert key={type} type={type}>
          {testMessages[type]}
        </Alert>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const alerts = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot="alert"]')];
    await expect(alerts).toHaveLength(types.length);
    const read = (alert: HTMLElement) => {
      const text = within(alert).getByText(testMessages[alert.dataset.type as (typeof types)[number]]);
      const parts = {
        box: getComputedStyle(alert),
        icon: getComputedStyle(alert, '::before'),
        text: getComputedStyle(text),
      };
      return Object.entries(parts).flatMap(([part, css]) =>
        [...css]
          .filter((name) => !name.startsWith('--'))
          .map((name) => `${part} ${name}: ${css.getPropertyValue(name)}`),
      );
    };
    for (const alert of alerts) {
      const { type } = alert.dataset;
      await expect(alert, type).toHaveStyle({
        display: 'block',
        borderWidth: '1px',
        borderRadius: '2px',
        padding: '12px 20px',
      });
      await expect(getComputedStyle(alert, '::before').content, type).toBe('none');
      const designLanguage = read(alert);
      setLook(null);
      const classic = read(alert);
      setLook('');
      await expect(designLanguage.length, type).toBeGreaterThan(0);
      await expect(
        classic.filter((line, index) => line !== designLanguage[index]),
        type,
      ).toEqual([]);
    }
  },
};

export const DesignLanguageDark: Story = { ...DesignLanguage, globals: { theme: 'dark' } };

/** Only the default look has the notice alert: a tone icon in front, a rounded box and regular text. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  args: { type: 'warn', children: 'Review the account connection.' },
  play: async ({ canvasElement }) => {
    const alert = canvasElement.querySelector<HTMLElement>('[data-slot="alert"]')!;
    await expect(alert).toHaveStyle({ display: 'flex', borderWidth: '1px', padding: '12px 16px', columnGap: '12px' });
    await expect(alert.querySelector('[data-slot="text"]')).toHaveStyle({
      fontSize: '14px',
      lineHeight: '20px',
      fontWeight: '500',
    });
    const icon = getComputedStyle(alert, '::before');
    await expect(icon.width).toBe('16px');
    await expect(icon.maskImage).not.toBe('none');
  },
};
