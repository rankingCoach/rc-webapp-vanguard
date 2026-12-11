import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ShortenUrlModal } from './ShortenUrlModal';
import { UrlShortenedModal } from './UrlShortenedModal/UrlShortenedModal';

const LONG_URL = 'https://www.example.com/blog/a-very-long-article-path-to-shorten';

const shortenButton = () => screen.getByRole('button', { name: /Shorten URL/ });

describe('ShortenUrlModal', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  test('classic: the sentence, the field, Shorten disabled until a valid long link', async () => {
    render(<ShortenUrlModal close={() => {}} onShorten={vi.fn()} />);
    expect(screen.getByText(/Shortening links has several benefits/)).toBeInTheDocument();
    expect(screen.queryByTestId('shorten-url')).toBeNull();
    expect(shortenButton()).toBeDisabled();
    await userEvent.type(screen.getByPlaceholderText('Enter your link here'), 'https://short.io/x');
    expect(shortenButton()).toBeDisabled();
  });

  test('a valid link calls onShorten with it and closes with isOk', async () => {
    const onShorten = vi.fn().mockResolvedValue('https://rcl.ink/abc');
    const close = vi.fn();
    render(<ShortenUrlModal close={close} onShorten={onShorten} />);
    await userEvent.type(screen.getByPlaceholderText('Enter your link here'), LONG_URL);
    await waitFor(() => expect(shortenButton()).toBeEnabled());
    await userEvent.click(shortenButton());
    expect(onShorten).toHaveBeenCalledWith(LONG_URL);
    await waitFor(() => expect(close).toHaveBeenCalledWith({ isOk: true }));
  });

  test('a failed shortening keeps the dialog open', async () => {
    const onShorten = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn();
    render(<ShortenUrlModal close={close} onShorten={onShorten} />);
    await userEvent.type(screen.getByPlaceholderText('Enter your link here'), LONG_URL);
    await waitFor(() => expect(shortenButton()).toBeEnabled());
    await userEvent.click(shortenButton());
    await waitFor(() => expect(onShorten).toHaveBeenCalled());
    expect(close).not.toHaveBeenCalled();
  });

  test('Cancel closes without isOk', async () => {
    const close = vi.fn();
    render(<ShortenUrlModal close={close} onShorten={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Cancel/ }));
    expect(close).toHaveBeenCalledWith({ isOk: false });
  });

  test('design language: the 480 px form dialog with the test ids', () => {
    document.body.setAttribute('data-design-language', '');
    render(<ShortenUrlModal close={() => {}} onShorten={vi.fn()} />);
    expect(screen.getByTestId('shorten-url')).toBeInTheDocument();
    expect(screen.getByTestId('shorten-url-input')).toBeInTheDocument();
  });
});

describe('UrlShortenedModal', () => {
  test('shows the short and the long link', () => {
    render(<UrlShortenedModal close={() => {}} shortUrl="https://rcl.ink/abc" longUrl={LONG_URL} />);
    expect(screen.getByText('https://rcl.ink/abc')).toBeInTheDocument();
    expect(screen.getByText(LONG_URL).closest('a')).toHaveAttribute('href', LONG_URL);
  });
});
