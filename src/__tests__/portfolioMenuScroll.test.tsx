import { act, fireEvent, renderHook } from '@testing-library/react';
import { usePortfolioMenu } from '../elements/usePortfolioMenu';

jest.mock('../elements/navigationInteraction', () => ({
  useNavigationMenuEvent: jest.fn(),
}));

describe('portfolio menu scroll work', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('does not schedule a frame when the route has no hero', () => {
    const frame = jest.spyOn(window, 'requestAnimationFrame');
    const { result } = renderHook(() => usePortfolioMenu('/resume'));
    expect(result.current.overHero).toBe(false);
    act(() => {
      fireEvent.scroll(window);
      fireEvent.resize(window);
    });
    expect(frame).not.toHaveBeenCalled();
  });

  it('stops geometry checks while the menu is open and rechecks on close', () => {
    const story = document.createElement('div');
    const hero = document.createElement('section');
    const frame = jest.spyOn(window, 'requestAnimationFrame');
    const readBounds = jest.spyOn(story, 'getBoundingClientRect');
    let top = 0;
    readBounds.mockImplementation(() => ({ top }) as DOMRect);
    story.setAttribute('data-navigation-story', '');
    hero.id = 'max-jumbo';
    Object.defineProperty(hero, 'offsetHeight', { value: 900 });
    story.appendChild(hero);
    document.body.appendChild(story);
    const { result, unmount } = renderHook(() => usePortfolioMenu('/'));
    try {
      expect(result.current.overHero).toBe(true);
      act(() => { result.current.setMenuOpen(true); });
      expect(result.current.overHero).toBe(false);
      readBounds.mockClear();
      for (let tick = 0; tick < 5; tick++) {
        act(() => {
          fireEvent.scroll(window);
          fireEvent.resize(window);
          jest.runOnlyPendingTimers();
        });
      }
      expect(frame).not.toHaveBeenCalled();
      expect(readBounds).not.toHaveBeenCalled();

      act(() => { result.current.setMenuOpen(false); });
      expect(result.current.overHero).toBe(true);

      top = -900;
      act(() => { fireEvent.scroll(window); jest.runOnlyPendingTimers(); });
      expect(result.current.overHero).toBe(false);
      top = -899;
      act(() => { fireEvent.resize(window); jest.runOnlyPendingTimers(); });
      expect(result.current.overHero).toBe(true);
    } finally {
      unmount();
      story.remove();
    }
  });
});
