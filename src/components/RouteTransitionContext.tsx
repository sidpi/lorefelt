"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useTransition,
} from "react";

interface NavigateOptions {
  scroll?: boolean;
}

interface RouteTransitionContextValue {
  isPending: boolean;
  navigate: (href: string, opts?: NavigateOptions) => void;
}

const RouteTransitionContext = createContext<RouteTransitionContextValue | null>(null);

/**
 * Provides a shared React transition boundary around `router.push` without reading search params.
 */
export function RouteTransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const navigate = useCallback(
    (href: string, opts?: NavigateOptions) => {
      startTransition(() => {
        if (opts) {
          router.push(href, opts);
        } else {
          router.push(href);
        }
      });
    },
    [router]
  );

  const value = useMemo(
    () => ({ isPending, navigate }),
    [isPending, navigate]
  );

  return (
    <RouteTransitionContext.Provider value={value}>
      {children}
    </RouteTransitionContext.Provider>
  );
}

/**
 * Returns the nearest route transition state and navigation helper, falling back safely if unprovided.
 */
export function useRouteTransition(): RouteTransitionContextValue {
  const context = useContext(RouteTransitionContext);
  const router = useRouter();

  const fallbackNavigate = useCallback(
    (href: string, opts?: NavigateOptions) => {
      if (opts) {
        router.push(href, opts);
      } else {
        router.push(href);
      }
    },
    [router]
  );

  return useMemo(
    () => context ?? { isPending: false, navigate: fallbackNavigate },
    [context, fallbackNavigate]
  );
}

/**
 * Smoothly dims active stream content during pending route transitions and fades in updated keys.
 */
export function TransitionStreamShell({
  children,
  transitionKey,
  className,
}: {
  children: React.ReactNode;
  transitionKey?: string;
  className?: string;
}) {
  const { isPending } = useRouteTransition();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const prevKeyRef = useRef<string | undefined>(transitionKey);

  useEffect(() => {
    if (prevKeyRef.current === transitionKey) return;
    prevKeyRef.current = transitionKey;

    const el = shellRef.current;
    if (!el) return;

    el.classList.remove("animate-lore-enter");
    void el.offsetWidth;
    el.classList.add("animate-lore-enter");
  }, [transitionKey]);

  const classes = [
    "transition-editorial",
    isPending ? "opacity-60 pointer-events-none" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={shellRef} aria-busy={isPending || undefined} className={classes}>
      {children}
    </div>
  );
}

type TransitionLinkProps = React.ComponentProps<typeof Link> & {
  pendingClassName?: string;
};

function isInternalHref(href: string): boolean {
  return href.startsWith("/") || !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(href);
}

/**
 * Wraps Next `<Link>` so plain left-clicks navigate inside the shared `RouteTransitionProvider` transition.
 */
export function TransitionLink({
  href,
  scroll,
  className,
  pendingClassName,
  onClick,
  target,
  download,
  children,
  ...rest
}: TransitionLinkProps) {
  const { isPending, navigate } = useRouteTransition();
  const hrefString = typeof href === "string" ? href : null;

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (target && target !== "_self") return;
    if (download !== undefined) return;
    if (!hrefString || !isInternalHref(hrefString)) return;

    event.preventDefault();
    navigate(hrefString, { scroll: scroll ?? false });
  }

  const combinedClassName = [
    className ?? "",
    isPending && pendingClassName ? pendingClassName : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Link
      href={href}
      scroll={scroll}
      target={target}
      download={download}
      onClick={handleClick}
      className={combinedClassName || undefined}
      {...rest}
    >
      {children}
    </Link>
  );
}
