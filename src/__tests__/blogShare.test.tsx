import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BlogShare from '@/components/Blog/BlogShare';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, Root } from 'react-dom/client';

describe('blog sharing', () => {
  const writeText = jest.fn();
  let originalShare: PropertyDescriptor | undefined;
  beforeEach(() => {
    originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    jest.spyOn(console, 'log').mockImplementation(() => {});
    window.history.replaceState({}, '', '/blog/homelab_architect?utm_source=old#heading');
  });
  afterEach(() => {
    jest.restoreAllMocks();
    if (originalShare) Object.defineProperty(navigator, 'share', originalShare);
    else Reflect.deleteProperty(navigator, 'share');
  });

  it('shows native sharing only when available and calls it with the tagged article payload', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<BlogShare slug="hello world" title="A & B" />);
    const button = screen.getByRole('button', { name: 'Share via device' });
    expect(share).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledWith({
      title: 'A & B',
      url: 'https://nirmalhk7.com/blog/hello%20world?utm_source=native&utm_medium=social&utm_campaign=blog_share&utm_content=article_footer&utm_term=hello+world',
    }));
    expect(await screen.findByRole('status')).toHaveTextContent(/share sheet completed/i);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('keeps native sharing hidden when unsupported', () => {
    Reflect.deleteProperty(navigator, 'share');
    render(<BlogShare slug="post" title="Post" />);
    expect(screen.queryByRole('button', { name: 'Share via device' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('renders safely on the server and hydrates with the same initial controls', async () => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: jest.fn() });
    const markup = renderToString(<BlogShare slug="post" title="Post" />);
    expect(markup).not.toContain('Share via device');
    const container = document.createElement('div');
    container.innerHTML = markup;
    document.body.appendChild(container);
    let root: Root | undefined;
    try {
      root = hydrateRoot(container, <BlogShare slug="post" title="Post" />);
      expect(await screen.findByRole('button', { name: 'Share via device' })).toBeInTheDocument();
    } finally {
      if (root) act(() => root?.unmount());
      container.remove();
    }
  });

  it('prevents overlapping requests and records one completion only after resolution', async () => {
    let resolveShare!: () => void;
    const share = jest.fn(() => new Promise<void>(resolve => { resolveShare = resolve; }));
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<BlogShare slug="post" title="Post" />);
    const button = await screen.findByRole('button', { name: 'Share via device' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(share).toHaveBeenCalledTimes(1);
    expect(console.log).not.toHaveBeenCalledWith('[Analytics] share', expect.anything());
    expect(writeText).not.toHaveBeenCalled();
    resolveShare();
    await waitFor(() => expect(console.log).toHaveBeenCalledWith('[Analytics] share', expect.objectContaining({
      method: 'native', item_id: 'post', share_action: 'native_completed',
      share_placement: 'article_footer', utm_source: 'native', utm_medium: 'social',
    })));
    expect(console.log).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(/share sheet completed/i);
    expect(writeText).not.toHaveBeenCalled();
  });

  it.each(['reject', 'throw'] as const)('treats AbortError (%s) as neutral and permits retry without clipboard activity', async mode => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    const share = jest.fn().mockResolvedValue(undefined);
    if (mode === 'throw') share.mockImplementationOnce(() => { throw abort; });
    else share.mockRejectedValueOnce(abort);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<BlogShare slug="post" title="Post" />);
    const button = await screen.findByRole('button', { name: 'Share via device' });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(console.log).not.toHaveBeenCalledWith('[Analytics] share', expect.anything());
    expect(console.log).not.toHaveBeenCalledWith('[Analytics] share_error', expect.anything());
    fireEvent.click(button);
    await waitFor(() => expect(console.log).toHaveBeenCalledWith('[Analytics] share', expect.objectContaining({ method: 'native', share_action: 'native_completed' })));
    expect(writeText).not.toHaveBeenCalled();
  });

  it.each(['reject', 'throw'] as const)('reports a genuine %s failure and keeps explicit copy fallback usable', async mode => {
    const share = mode === 'reject'
      ? jest.fn().mockRejectedValue(new Error('unavailable'))
      : jest.fn(() => { throw new Error('unavailable'); });
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<BlogShare slug="post" title="Post" />);
    const button = await screen.findByRole('button', { name: 'Share via device' });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/use copy link/i));
    expect(console.log).toHaveBeenCalledWith('[Analytics] share_error', expect.objectContaining({
      method: 'native', item_id: 'post', share_action: 'native_failed', utm_source: 'native',
    }));
    expect(console.log).not.toHaveBeenCalledWith('[Analytics] share', expect.anything());
    expect(writeText).not.toHaveBeenCalled();
    writeText.mockRejectedValueOnce(new Error('clipboard denied'));
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    const manual = await screen.findByRole('textbox', { name: 'Share link to copy' });
    if (!(manual instanceof HTMLInputElement)) throw new Error('Expected a selectable share link input');
    expect(manual.value).toContain('utm_source=copy');
    fireEvent.focus(manual);
    expect(manual.selectionStart).toBe(0);
    expect(manual.selectionEnd).toBe(manual.value.length);
    expect(manual.value).toContain('utm_term=post');
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it.each(['success', 'reject', 'throw'] as const)('allows another native attempt after %s settles', async outcome => {
    const share = outcome === 'throw'
      ? jest.fn()
          .mockImplementationOnce(() => { throw new Error('unavailable'); })
          .mockResolvedValueOnce(undefined)
      : outcome === 'reject'
        ? jest.fn()
            .mockRejectedValueOnce(new Error('unavailable'))
            .mockResolvedValueOnce(undefined)
        : jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    render(<BlogShare slug="post" title="Post" />);
    const button = await screen.findByRole('button', { name: 'Share via device' });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(console.log).toHaveBeenCalledWith('[Analytics] share', expect.objectContaining({
      method: 'native', share_action: 'native_completed',
    })));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('provides platform composers with fresh campaign tags on canonical production URLs', () => {
    render(<BlogShare slug="homelab_architect" title="Homelab & architecture" />);
    for (const [name, source, parameter] of [
      ['X', 'x', 'url'], ['Facebook', 'facebook', 'u'], ['LinkedIn', 'linkedin', 'url'], ['Bluesky', 'bluesky', 'text'],
    ]) {
      const link = screen.getByRole('link', { name: `Share on ${name}` });
      const composer = new URL(link.getAttribute('href') || '');
      const value = composer.searchParams.get(parameter) || '';
      const shared = new URL(source === 'bluesky' ? value.split('\n\n')[1] : value);
      expect(shared.origin + shared.pathname).toBe('https://nirmalhk7.com/blog/homelab_architect');
      expect(Object.fromEntries(shared.searchParams)).toEqual({
        utm_source: source, utm_medium: 'social', utm_campaign: 'blog_share',
        utm_content: 'article_footer', utm_term: 'homelab_architect',
      });
      expect(shared.hash).toBe('');
    }
    expect(screen.getByRole('button', { name: 'Copy link for Instagram' })).toBeInTheDocument();
  });

  it('records article, destination, placement and time for composer clicks', () => {
    render(<BlogShare slug="homelab_architect" title="Homelab" />);
    const link = screen.getByRole('link', { name: 'Share on X' });
    link.addEventListener('click', event => event.preventDefault());
    fireEvent.click(link);
    expect(console.log).toHaveBeenCalledWith('[Analytics] share', expect.objectContaining({
      method: 'x', item_id: 'homelab_architect', content_type: 'blog_post',
      share_action: 'composer_opened', share_placement: 'article_footer',
      shared_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      utm_source: 'x', utm_medium: 'social', utm_campaign: 'blog_share',
    }));
  });

  it('encodes email subject spaces for mail clients and retains tagged link in body', () => {
    render(<BlogShare slug="homelab_architect" title="Homelab & architecture" />);
    const href = screen.getByRole('link', { name: 'Share on Email' }).getAttribute('href') || '';
    expect(href).toContain('subject=Homelab%20%26%20architecture');
    expect(decodeURIComponent(href)).toContain('utm_source=email&utm_medium=email&utm_campaign=blog_share');
  });

  it('copies Instagram-tagged link and announces manual posting instructions', async () => {
    render(<BlogShare slug="homelab_architect" title="Homelab" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy link for Instagram' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Instagram link copied'));
    expect(writeText).toHaveBeenCalledWith('https://nirmalhk7.com/blog/homelab_architect?utm_source=instagram&utm_medium=social&utm_campaign=blog_share&utm_content=article_footer&utm_term=homelab_architect');
    expect(console.log).toHaveBeenCalledWith('[Analytics] share', expect.objectContaining({ method: 'instagram', share_action: 'link_copied' }));
  });

  it('offers selectable tagged URL when clipboard fails without reporting a successful share', async () => {
    writeText.mockRejectedValue(new Error('Clipboard denied'));
    render(<BlogShare slug="homelab_architect" title="Homelab" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Share link to copy' })).toBeInTheDocument());
    expect(screen.getByRole('textbox')).toHaveValue('https://nirmalhk7.com/blog/homelab_architect?utm_source=copy&utm_medium=referral&utm_campaign=blog_share&utm_content=article_footer&utm_term=homelab_architect');
    expect(console.log).not.toHaveBeenCalledWith('[Analytics] share', expect.anything());
    expect(console.log).toHaveBeenCalledWith('[Analytics] share_error', expect.objectContaining({ method: 'copy' }));
  });
});
