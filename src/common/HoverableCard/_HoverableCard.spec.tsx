import { appScreen, render } from '@test-utils/test-utils';
import { fireEvent, getByTestId, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { HoverableCard } from './HoverableCard';

describe('HoverableCard component tests', () => {
  test('should render title', async () => {
    const title = 'Test Title';
    render(
      <HoverableCard title={title} onClick={() => {}}>
        Child
      </HoverableCard>,
    );

    const titleEl = await appScreen.findByTestId('title');
    expect(titleEl.innerHTML).toBe(title);
  });

  test('should render subtitle', async () => {
    const subTitle = 'Test Subtitle';
    render(
      <HoverableCard subtitles={[subTitle]} onClick={() => {}}>
        Child
      </HoverableCard>,
    );

    const subTitleEl = await appScreen.findByTestId('subtitle');
    expect(subTitleEl.innerHTML).toBe(subTitle);
  });

  test('should be able to click on body', async () => {
    let clicked = false;
    render(
      <HoverableCard
        testId={'body'}
        subtitles={[]}
        onClick={() => {
          clicked = true;
        }}
      >
        Child
      </HoverableCard>,
    );
    const user = userEvent.setup();
    const body = await appScreen.findByTestId('body');

    await user.click(body);

    expect(clicked).toBe(true);
  });

  test('should be able to click on cta', async () => {
    let clicked = false;
    render(
      <HoverableCard
        testId={'body'}
        subtitles={[]}
        onClick={() => {
          clicked = true;
        }}
      >
        Child
      </HoverableCard>,
    );
    const user = userEvent.setup();
    const body = await appScreen.findByTestId('body');
    const cta = await within(body).findByTestId('cta');
    await user.click(cta);
    expect(clicked).toBe(true);
  });

  test('click on body should be called only once', async () => {
    let clickedCount = 0;
    render(
      <HoverableCard
        testId={'body'}
        subtitles={[]}
        onClick={() => {
          clickedCount++;
        }}
      >
        Child
      </HoverableCard>,
    );
    const user = userEvent.setup();
    const body = await appScreen.findByTestId('body');

    await user.click(body);

    expect(clickedCount).toBe(1);
  });

  test('click on cta should be called only once', async () => {
    let clickedCount = 0;
    render(
      <HoverableCard
        testId={'body'}
        subtitles={[]}
        onClick={() => {
          clickedCount++;
        }}
      >
        Child
      </HoverableCard>,
    );
    const user = userEvent.setup();
    const body = await appScreen.findByTestId('body');
    const cta = await within(body).findByTestId('cta');
    await user.click(cta);

    expect(clickedCount).toBe(1);
  });

  test('shows the arrow instead of the cta when showArrowRight is set', async () => {
    render(
      <HoverableCard title={'T'} showArrowRight={true} onClick={() => {}}>
        Child
      </HoverableCard>,
    );
    expect(appScreen.queryByTestId('cta')).toBeNull();
  });
});
