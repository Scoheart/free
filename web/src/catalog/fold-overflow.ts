const callbacks = new Map<Element, (overflow: boolean) => void>();
let viewport: IntersectionObserver | undefined;
let sizes: ResizeObserver | undefined;

export function observeFoldOverflow(text: HTMLElement, onChange: (overflow: boolean) => void) {
  sizes ??= new ResizeObserver((entries) => {
    for (const { target } of entries) {
      callbacks.get(target)?.(target.scrollHeight > target.clientHeight + 2);
    }
  });
  const resize = sizes;
  viewport ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) resize.observe(target);
      else resize.unobserve(target);
    }
  }, { rootMargin: "200px" });
  const intersection = viewport;
  callbacks.set(text, onChange);
  intersection.observe(text);

  return () => {
    callbacks.delete(text);
    intersection.unobserve(text);
    resize.unobserve(text);
  };
}
