import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';

/** Number of Firestore reads that have been subscribed to but have not delivered their first result yet. */
const pendingReads = new BehaviorSubject<number>(0);

/** True while at least one Firestore collection or document is still loading. */
export const dataLoading$: Observable<boolean> = pendingReads.pipe(
  map(count => count > 0),
  distinctUntilChanged()
);

/**
 * Counts a Firestore read as pending from subscription until its first value,
 * error, completion or unsubscribe. Later live updates do not show the loader again.
 */
export function trackDataLoad<T>(source: Observable<T>): Observable<T> {
  return new Observable<T>(observer => {
    let waiting = true;
    pendingReads.next(pendingReads.value + 1);
    const settled = () => {
      if (waiting) {
        waiting = false;
        pendingReads.next(Math.max(0, pendingReads.value - 1));
      }
    };
    const subscription = source.subscribe({
      next: value => { settled(); observer.next(value); },
      error: error => { settled(); observer.error(error); },
      complete: () => { settled(); observer.complete(); }
    });
    return () => { settled(); subscription.unsubscribe(); };
  });
}
