import React from 'react';
import {act, render} from '@testing-library/react';
import {useAnalytics} from '@/hooks/useAnalytics';
const handlers = new Map<string, Set<(...args:unknown[])=>void>>();
let mockRouter={pathname:'/',asPath:'/',events:{on:(name:string,callback:(...args:unknown[])=>void)=>{ if (!handlers.has(name)) handlers.set(name,new Set()); handlers.get(name)?.add(callback); },off:(name:string,callback:(...args:unknown[])=>void)=>handlers.get(name)?.delete(callback)}};
jest.mock('next/router',()=>({useRouter:()=>mockRouter}));
const Probe=()=>{useAnalytics();return null;};
const emit=(name:string,...args:unknown[])=>handlers.get(name)?.forEach(callback=>callback(...args));

test('owns exactly one page view through Strict Mode, route, hash, shallow and failed transitions',()=>{
  jest.useFakeTimers(); const spy=jest.spyOn(console,'log').mockImplementation(()=>{});
  const {unmount,rerender}=render(<React.StrictMode><Probe /></React.StrictMode>);
  act(()=>jest.advanceTimersByTime(0));
  expect(spy.mock.calls.filter(call=>call[0]==='[Analytics] page_view')).toHaveLength(1);
  mockRouter={...mockRouter};
  rerender(<React.StrictMode><Probe /></React.StrictMode>);
  act(()=>jest.advanceTimersByTime(0));
  expect(spy.mock.calls.filter(call=>call[0]==='[Analytics] page_view')).toHaveLength(1);
  act(()=>{emit('hashChangeComplete','/#contact');emit('routeChangeComplete','/projects?id=atskit',{shallow:true});jest.advanceTimersByTime(0);});
  expect(spy.mock.calls.filter(call=>call[0]==='[Analytics] page_view')).toHaveLength(1);
  act(()=>{emit('routeChangeComplete','/blog');jest.advanceTimersByTime(0);});
  expect(spy.mock.calls.filter(call=>call[0]==='[Analytics] page_view')).toHaveLength(2);
  act(()=>emit('routeChangeError',{cancelled:false}));
  expect(spy).toHaveBeenCalledWith('[Analytics] exception',expect.objectContaining({error_category:'navigation'}));
  unmount(); expect(jest.getTimerCount()).toBe(0); expect([...handlers.values()].every(set=>set.size===0)).toBe(true);
  spy.mockRestore();jest.useRealTimers();
});

test.each([16, 2200])('waits for animated page replacement (%i ms) before capturing the next page title', async delay => {
  jest.useFakeTimers();const spy=jest.spyOn(console,'log').mockImplementation(()=>{});
  mockRouter = { ...mockRouter, asPath: '/', pathname: '/' };
  const height = jest.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(window.innerHeight + 1000);
  const originalScroll = window.scrollY;
  window.scrollY = 0;
  const { unmount, container } = render(<div data-analytics-page="/"><Probe /></div>);
  try {
    document.title = 'Home';
    act(() => jest.advanceTimersByTime(0));
    act(() => emit('routeChangeComplete', '/blog'));
    act(() => jest.advanceTimersByTime(delay));
    expect(spy.mock.calls.filter(call => call[0] === '[Analytics] page_view')).toHaveLength(1);
    await act(async () => {
      container.firstElementChild?.setAttribute('data-analytics-page', '/blog');
      document.title = 'Writing';
      window.scrollY = 1000;
      jest.advanceTimersByTime(32);
    });
    expect(spy).toHaveBeenCalledWith('[Analytics] page_view', expect.objectContaining({
      page_path: '/blog', page_title: 'Writing',
    }));
    expect(spy.mock.calls.filter(call => call[0] === '[Analytics] page_view')).toHaveLength(2);
    expect(spy).toHaveBeenCalledWith('[Analytics] page_summary', expect.objectContaining({
      page_path: '/', max_scroll_percentage: 0,
    }));
  } finally {
    unmount();
    window.scrollY = originalScroll;
    height.mockRestore();
    spy.mockRestore();
    jest.useRealTimers();
  }
});

test('records SPA navigation duration and previous page without duplicating page views',()=>{
  jest.useFakeTimers();const spy=jest.spyOn(console,'log').mockImplementation(()=>{});
  mockRouter={...mockRouter,asPath:'/',pathname:'/'};
  const {unmount}=render(<Probe />);act(()=>jest.advanceTimersByTime(0));
  act(()=>{emit('routeChangeStart','/projects',{shallow:false});jest.advanceTimersByTime(150);emit('routeChangeComplete','/projects',{shallow:false});jest.advanceTimersByTime(0);});
  expect(spy).toHaveBeenCalledWith('[Analytics] navigation_timing',expect.objectContaining({destination_page_path:'/projects',previous_page_path:'/',duration_msec:150,action:'complete'}));
  expect(spy).toHaveBeenCalledWith('[Analytics] page_view',expect.objectContaining({page_path:'/projects',page_referrer:'http://localhost/'}));
  unmount();spy.mockRestore();jest.useRealTimers();
});

test('distinguishes cancelled and failed navigation without recording exception messages',()=>{
  jest.useFakeTimers();const spy=jest.spyOn(console,'log').mockImplementation(()=>{});
  mockRouter={...mockRouter,asPath:'/',pathname:'/'};
  const {unmount}=render(<Probe />);act(()=>jest.advanceTimersByTime(0));
  act(()=>{emit('routeChangeStart','/blog');jest.advanceTimersByTime(90);emit('routeChangeError',{cancelled:true,message:'private@example.com'},'/blog');});
  expect(spy).toHaveBeenCalledWith('[Analytics] navigation_timing',expect.objectContaining({action:'cancelled',duration_msec:90}));
  expect(spy.mock.calls.filter(call=>call[0]==='[Analytics] exception')).toHaveLength(0);
  act(()=>{emit('routeChangeStart','/projects');jest.advanceTimersByTime(50);emit('routeChangeError',{cancelled:false,message:'private@example.com'},'/projects');});
  expect(spy).toHaveBeenCalledWith('[Analytics] navigation_timing',expect.objectContaining({action:'error',duration_msec:50}));
  expect(JSON.stringify(spy.mock.calls)).not.toContain('private@example.com');
  unmount();spy.mockRestore();jest.useRealTimers();
});

test('ignores repeated completions but counts returning to a previously visited page', () => {
  jest.useFakeTimers();
  const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
  mockRouter = { ...mockRouter, asPath: '/', pathname: '/' };
  const { unmount } = render(<Probe />);
  const visit = (url: string) => act(() => {
    emit('routeChangeComplete', url);
    jest.advanceTimersByTime(16);
  });
  act(() => jest.advanceTimersByTime(0));
  for (const url of ['/blog', '/blog', '/en-US/blog', '/blog#writing', '/']) visit(url);
  const views = spy.mock.calls.filter(([event]) => event === '[Analytics] page_view');
  expect(views.map(([, payload]) => payload.page_path)).toEqual(['/', '/blog', '/']);
  expect(views[2][1].page_referrer).toBe('http://localhost/blog');
  unmount();
  spy.mockRestore();
  jest.useRealTimers();
});

test('keeps tracking the visible page when Back interrupts an animated transition', () => {
  jest.useFakeTimers();
  const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
  mockRouter = { ...mockRouter, asPath: '/privacy', pathname: '/privacy' };
  const { unmount, getByRole } = render(
    <div data-analytics-page="/privacy"><Probe /><button>Continue</button></div>
  );
  try {
    act(() => jest.advanceTimersByTime(0));
    act(() => {
      emit('routeChangeComplete', '/');
      jest.advanceTimersByTime(32);
      emit('routeChangeComplete', '/privacy');
      jest.advanceTimersByTime(2100);
    });
    getByRole('button').click();
    const events = (name: string) => spy.mock.calls.filter(([label]) => label === '[Analytics] ' + name);
    expect(events('page_view')).toHaveLength(1);
    expect(events('page_summary')).toHaveLength(0);
    expect(events('button_click').map(([, payload]) => payload.page_path)).toEqual(['/privacy']);
  } finally {
    unmount();
    spy.mockRestore();
    jest.useRealTimers();
  }
});
