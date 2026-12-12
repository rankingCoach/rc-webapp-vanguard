import React from 'react';

/**
 * UI SDK `render` prop (arch stream gap 1, review row 10; plan §41.5): a part renders its default element, or the
 * consumer's element with the part's props merged in, or whatever the consumer builds from the part's props and
 * state. No `asChild`.
 */
export type RenderProp<State> =
  | React.ReactElement
  | ((props: Record<string, unknown> & { ref?: React.Ref<HTMLElement> }, state: State) => React.ReactElement);

type AnyProps = Record<string, unknown>;
type AnyRef = React.Ref<HTMLElement> | undefined;

/** All refs receive the node and keep their React 19 detach behavior. */
export const mergeRefs =
  <T extends HTMLElement>(...refs: (React.Ref<T> | undefined)[]): React.RefCallback<T> =>
  (node) => {
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') {
        const cleanup = ref(node);
        return typeof cleanup === 'function' ? cleanup : () => ref(null);
      }
      if (ref) {
        ref.current = node;
        return () => {
          ref.current = null;
        };
      }
    });
    if (node) return () => cleanups.forEach((cleanup) => cleanup?.());
  };

/**
 * Part props + the consumer element's own props:
 * - className: joined, part first;
 * - style: merged, consumer last;
 * - event handlers: consumer first; if it calls `event.preventDefault()` the part's handler is skipped;
 * - data-* the part sets (its slot and state contract) are kept; every other prop: the consumer's wins.
 */
export const mergePartProps = (part: AnyProps, consumer: AnyProps): AnyProps => {
  const out: AnyProps = { ...part };
  for (const [key, value] of Object.entries(consumer)) {
    if (key === 'ref' || key === 'children') continue;
    const own = part[key];
    if (key === 'className') {
      out.className = [own, value].filter(Boolean).join(' ') || undefined;
    } else if (key === 'style') {
      out.style = { ...(own as React.CSSProperties | undefined), ...(value as React.CSSProperties | undefined) };
    } else if (/^on[A-Z]/.test(key) && typeof value === 'function' && typeof own === 'function') {
      out[key] = (event: { defaultPrevented?: boolean } | undefined, ...rest: unknown[]) => {
        (value as (...args: unknown[]) => void)(event, ...rest);
        if (!event?.defaultPrevented) (own as (...args: unknown[]) => void)(event, ...rest);
      };
    } else if (key.startsWith('data-') && own !== undefined) {
      // the part's slot / state attribute is the contract: keep it
    } else {
      out[key] = value;
    }
  }
  return out;
};

/** The element a part renders: its default tag, the consumer's element (merged) or the consumer's function result. */
export const renderPartElement = <State>(
  defaultTag: keyof React.JSX.IntrinsicElements,
  partProps: AnyProps & { children?: React.ReactNode },
  render: RenderProp<State> | undefined,
  state: State,
  ref: AnyRef,
): React.ReactElement => {
  if (typeof render === 'function') return render({ ...partProps, ref }, state);
  if (React.isValidElement(render)) {
    const consumer = render.props as AnyProps & { ref?: AnyRef; children?: React.ReactNode };
    const merged = mergePartProps(partProps, consumer);
    merged.ref = mergeRefs(ref, consumer.ref);
    return React.cloneElement(render, merged, consumer.children ?? partProps.children);
  }
  return React.createElement(defaultTag, { ...partProps, ref });
};
