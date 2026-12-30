import { useEffect, useRef, useState, type ReactNode } from 'react';

// Scorrimento orizzontale con la barra sempre agganciata al bordo inferiore dello schermo
export default function ScrollX({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ inner: 0, outer: 0 });

  useEffect(() => {
    const el = content.current!;
    const measure = () => setSize({ inner: el.scrollWidth, outer: el.clientWidth });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);

  const sync = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    if (from && to && to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft;
  };

  return (
    <>
      <div ref={content} onScroll={() => sync(content.current, bar.current)} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      <div ref={bar} onScroll={() => sync(bar.current, content.current)} aria-hidden="true"
        className={`scroll-x-bar sticky bottom-0 overflow-x-scroll border-t border-gray-200 bg-white ${size.inner > size.outer ? '' : 'hidden'}`}>
        <div style={{ width: size.inner, height: 1 }} />
      </div>
    </>
  );
}
