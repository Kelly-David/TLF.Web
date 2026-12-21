import { Observable } from 'rxjs';
import { trackDataLoad } from './data-loading';

/** Only enabled by the isolated build browser; normal visitors get the loading indicator tracking instead. */
export function trackPrerenderRead<T>(source: Observable<T>, label: string): Observable<T> {
  const state = typeof window !== 'undefined' ? (window as any).__tlfPrerender : undefined;
  if (!state) return trackDataLoad(source);
  return new Observable<T>(observer => {
    state.pending++;
    let waiting = true;
    const settled = () => {
      if (waiting) { waiting = false; state.pending--; }
      state.changedAt = Date.now();
    };
    const subscription = source.subscribe({
      next: value => { settled(); observer.next(value); },
      error: error => { state.errors.push(label); settled(); observer.error(error); },
      complete: () => { settled(); observer.complete(); }
    });
    return () => { settled(); subscription.unsubscribe(); };
  });
}
