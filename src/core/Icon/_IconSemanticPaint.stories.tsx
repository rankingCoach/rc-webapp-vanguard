import { DirectoriesCardDivergences } from '@common/BusinessDirectoriesCard/DirectoriesCardDivergences';
import { CellRenderer } from '@common/EntityListPage/EntityListTable/CellRenderer';
import { StatusInfo } from '@common/StatusInfo/StatusInfo';
import { WebsiteBuildProgressSummary } from '@common/WebsiteBuildProgressSummary/WebsiteBuildProgressSummary';
import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { ActionBarMessage } from '@vanguard/ActionBar/ActionBarTemplates/ActionBarMessage/ActionBarMessage';
import { GalleryFeedbackModal } from '@vanguard/Gallery/Gallery/GalleryFeedbackModal/GalleryFeedbackModal';
import { Tab } from '@vanguard/Tabs/Tab/Tab';
import { expect, waitFor } from 'storybook/test';

export default { title: 'Vanguard/Icon/Semantic paint' };

const tones = {
  ok: '--vgk-role-ok-fg',
  warn: '--vgk-role-warn-fg',
  error: '--vgk-role-err-fg',
  info: '--vgk-role-accent',
  muted: '--vgk-role-fg-muted',
};
type Tone = keyof typeof tones;
const actionTones = { success: 'ok', warning: 'warn', error: 'error', info: 'info' } as const;

export const StatusGlyphs: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      {Object.entries(tones).map(([name, role]) => <span key={name} data-tone={name} style={{ color: `var(${role})` }} />)}
      {(['success', 'warning', 'error', 'info'] as const).map(type => (
        <div key={type} data-case={type}><ActionBarMessage type={type} title={type} /></div>
      ))}
      <div data-case="directory">
        <DirectoriesCardDivergences divergences={[
          { fieldReadable: 'Name', theirValue: 'Sample', inSync: true },
          { fieldReadable: 'Phone', inSync: false },
        ]} />
      </div>
      <div data-case="compact-directory">
        <DirectoriesCardDivergences variant="compact" divergences={[
          { fieldReadable: 'Name', theirValue: 'Sample', inSync: true },
          { fieldReadable: 'Phone', inSync: false },
        ]} />
      </div>
      <div data-case="entities">
        <CellRenderer item={{ ready: true }} column={{ key: 'ready', header: 'Ready', type: 'boolean' }} />
        <CellRenderer item={{ ready: false }} column={{ key: 'ready', header: 'Ready', type: 'boolean' }} />
      </div>
      <div data-case="progress">
        <WebsiteBuildProgressSummary
          status={{ tone: 'done', badge: '', text: '' }}
          showStatus={false}
          phases={[{ key: 'plan', label: 'Plan', state: 'done' }]}
          pages={[{ pageId: 'home', label: 'Home', state: 'done' }, { pageId: 'about', label: 'About', state: 'failed' }]}
        />
      </div>
      <div data-case="requested">
        <StatusInfo title="Campaign" description="Campaign" status="ACTIVE" badgeStatus="success"
          statusLabel="Active" button="" buttonCta={() => {}} requestedStatus="PAUSED" />
      </div>
      <div data-case="tab">
        <Tab label="Listing" tabIcons={['unknown-directory']} hasError />
      </div>
      <GalleryFeedbackModal
        close={() => {}}
        mediaItems={[{ objectType: 'PHOTO' }, { objectType: 'PHOTO', isInvalid: true }]}
        mediaItemsErrors={{ 'Unsupported image': { mediaItemsWithErrors: ['Sample'] } }}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const probes: [string, Tone][] = [
      ...Object.entries(actionTones).map(([type, tone]): [string, Tone] => [`[data-case="${type}"]`, tone]),
      ['[data-case="directory"] [data-icon="check"]', 'ok'],
      ['[data-case="directory"] [data-icon="close"]', 'error'],
      ['[data-case="compact-directory"] [data-icon="check"]', 'ok'],
      ['[data-case="compact-directory"] [data-icon="close"]', 'error'],
      ['[data-case="entities"] [data-icon="check"]', 'ok'],
      ['[data-case="entities"] [data-icon="close"]', 'muted'],
      ['[data-case="progress"] [data-phase-state="done"]', 'ok'],
      ['[data-case="progress"] [data-page-state="done"]', 'ok'],
      ['[data-case="progress"] [data-page-state="failed"]', 'warn'],
      ['[data-case="requested"] [data-icon="warning"]', 'warn'],
      ['[data-case="tab"] [data-icon="exclamation"]', 'error'],
      ['[data-slot="gallery-feedback-modal-success"] [data-icon="check"]', 'ok'],
      ['[data-slot="error-images-list-summary"] [data-icon="exclamation"]', 'error'],
    ];
    const paths = await waitFor(() => probes.map(([selector, tone]) => {
      const path = document.body.querySelector(`${selector} svg path`);
      expect(path, selector).toBeTruthy();
      return { selector, tone, path: path! };
    }));
    const verify = () => Object.fromEntries(paths.map(({ path, selector, tone }) => [
      selector, getComputedStyle(path).fill === getComputedStyle(canvasElement.querySelector(`[data-tone="${tone}"]`)!).color,
    ]));
    const { defaultLookLight, defaultLookDark } = readPresetStyles(verify);
    const expected = Object.fromEntries(probes.map(([selector]) => [selector, true]));
    expect([defaultLookLight, defaultLookDark]).toEqual([expected, expected]);
  },
};
