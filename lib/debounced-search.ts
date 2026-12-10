/**
 * S5: Debounced search runner with AbortController cancellation and sequence guard
 * so rapid typing fires at most one request and stale out-of-order responses never
 * overwrite newer results.
 */
export function createDebouncedSearchRunner<TArgs, TResult>(options: {
  delayMs: number;
  fetcher: (args: TArgs, signal: AbortSignal) => Promise<TResult>;
  onSuccess: (result: TResult) => void;
  onError?: (err: unknown) => void;
  onSettled?: () => void;
}) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let controller: AbortController | null = null;
  let seq = 0;

  function cancel() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (controller !== null) {
      controller.abort();
      controller = null;
    }
    seq += 1;
  }

  function schedule(args: TArgs, immediate = false) {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const run = async () => {
      timer = null;
      if (controller !== null) {
        controller.abort();
      }
      const nextController = new AbortController();
      controller = nextController;
      const mySeq = ++seq;
      try {
        const result = await options.fetcher(args, nextController.signal);
        if (mySeq !== seq || nextController.signal.aborted) return;
        options.onSuccess(result);
      } catch (err) {
        if (mySeq !== seq || nextController.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        options.onError?.(err);
      } finally {
        if (mySeq === seq && !nextController.signal.aborted) {
          options.onSettled?.();
        }
      }
    };

    if (immediate || options.delayMs <= 0) {
      void run();
    } else {
      timer = setTimeout(() => {
        void run();
      }, options.delayMs);
    }
  }

  return { schedule, cancel };
}
