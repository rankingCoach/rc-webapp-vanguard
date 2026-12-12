import themes from './rc-themes/rc-themes.json' with { type: 'json' };

/**
 * The "Host theme" toolbar: rc-webapp's co-brand themes, compiled into ./rc-themes/ by
 * scripts/refresh-rc-themes.mjs. The stock Storybook theme (./theming.css) stays the default and is never touched
 * while it is selected, so stories that disable it (withoutStorybookTheme) and every current assertion keep their
 * paint. Picking an rc theme switches theming.css off and injects that theme's sheet; picking the stock theme again
 * restores theming.css exactly as it was.
 */
export type RcTheme = { id: string; title: string; definition: string; generateDark?: boolean };
export const RC_THEMES: RcTheme[] = themes;
export const DEFAULT_HOST_THEME = 'storybook';
export const hostThemeToolbarItems = [
  { value: DEFAULT_HOST_THEME, title: 'Stock Storybook' },
  ...RC_THEMES.map(({ id, title }) => ({ value: id, title })),
];

let active = DEFAULT_HOST_THEME;
let restore: Array<() => void> = [];

// The stock sheet's owner element (Vite dev: <style data-vite-dev-id=".../.storybook/theming.css">). It is switched off
// with media="not all" rather than sheet.disabled, so a story's own withoutStorybookTheme state is left alone.
const stockOwners = (doc: Document) =>
  Array.from(doc.querySelectorAll<HTMLElement>('style[data-vite-dev-id], link[data-vite-dev-id]')).filter((owner) =>
    (owner.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'),
  );

export const applyHostTheme = (id: string, css: string | undefined, doc: Document = document) => {
  if (id !== DEFAULT_HOST_THEME && !css) throw new Error(`no compiled CSS for host theme ${id} (run scripts/refresh-rc-themes.mjs)`);
  if (id === active && id === DEFAULT_HOST_THEME) return;
  if (id === DEFAULT_HOST_THEME) {
    doc.querySelector('style[data-rc-host-theme]')?.remove();
    restore.forEach((undo) => undo());
    restore = [];
    active = id;
    return;
  }
  if (active === DEFAULT_HOST_THEME) {
    restore = stockOwners(doc).map((owner) => {
      const media = owner.getAttribute('media');
      owner.setAttribute('media', 'not all');
      return () => {
        if (media === null) owner.removeAttribute('media');
        else owner.setAttribute('media', media);
      };
    });
  }
  let style = doc.querySelector<HTMLStyleElement>('style[data-rc-host-theme]');
  if (!style) {
    style = doc.createElement('style');
    style.setAttribute('data-rc-host-theme', '');
    doc.head.append(style);
  }
  style.setAttribute('data-rc-host-theme', id);
  style.textContent = css ?? '';
  active = id;
};
