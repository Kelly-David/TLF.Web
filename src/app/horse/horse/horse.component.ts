import { Component, Input, OnChanges, OnInit, OnDestroy } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { combineLatest, forkJoin, Observable, of, Subscription } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, take } from 'rxjs/operators';
import { HorseService } from 'src/app/shared/services/horse.service';
import { Image } from '../../shared/models/web.models';
import { ViewService } from '../../shared/services/view.service';
import { Strings } from 'src/app/shared/strings';

@Component({
  selector: 'app-horse',
  templateUrl: './horse.component.html',
  styleUrls: ['./horse.component.scss']
})
export class HorseComponent implements OnChanges, OnDestroy {

  @Input() horseID = '' as string;

  public horse$!: Observable<any>;
  public familyIds$!: Observable<string[]>;
  /** Site routes for the sire and dam, when those horses have their own page. */
  public parentRoutes$!: Observable<{ sire?: string; dam?: string }>;

  private images!: Subscription;

  public progenyLoading = false;
  public sortedProgeny: Array<{ id: string; name?: string; year?: number }> = [];
  public contentReady = false;
  public contentImages!: Image[];

  // grouped accolades
  public groupedAccolades: { [year: string]: any[] } = {};
  public groupedAccoladesKeys: string[] = [];
  // flat sorted accolades list (sorted by year desc)
  public sortedAccolades: any[] = [];
  // progeny accolades grouped by progeny name (include progeny id and basic horse fields)
  public progenyAccolades: Array<{ id: string; name: string; accolades: any[]; sire?: string; dam?: string; color?: string; gender?: string; year?: number }> = [];
  private progenySubs: Subscription[] = [];
  private horseSub?: Subscription;

  constructor(
    private titleService: Title,
    private horseService: HorseService,
  ) { }

  // Horse pages live at /horse/<name-with-hyphens>; a route document exists only for horses on the site.
  private parentRoute(name: string): Observable<string | undefined> {
    const slug = name.trim().split(/\s+/).join('-').toLowerCase();
    if (!slug || /[\/?#%]/.test(slug)) return of(undefined);
    return this.horseService.V1GetHorseIdByRoute(slug).pipe(
      take(1),
      map(route => route ? slug : undefined),
      catchError(() => of(undefined))
    );
  }

  public priceTiers = Strings.salesPriceTiers;
  public tierSlots = [1, 2, 3, 4];

  public priceTier(horse: any): number {
    const tier = Number(horse?.priceTier);
    return tier >= 1 && tier <= 4 ? tier : 0;
  }

  public priceGuide(horse: any): string {
    const tier = this.priceTier(horse);
    return tier ? Strings.salesPriceTiers[tier - 1].label : Strings.salesPriceOnRequest;
  }


  ngOnDestroy(): void {
    
    this.images?.unsubscribe();
    if (this.horseSub) {
      this.horseSub.unsubscribe();
    }
    this.progenySubs.forEach(s => s.unsubscribe());
  }

  ngOnChanges() {
    if (this.horseID !== '') {
      this.images?.unsubscribe();
      this.contentReady = false;
      this.contentImages = [];

      this.horse$   = this.horseService.V1GetHorseById(this.horseID);
      this.parentRoutes$ = this.horse$.pipe(
        map(horse => [horse?.sire || '', horse?.dam || ''] as [string, string]),
        distinctUntilChanged((a, b) => a[0] === b[0] && a[1] === b[1]),
        switchMap(([sire, dam]) => combineLatest([this.parentRoute(sire), this.parentRoute(dam)])),
        map(([sire, dam]) => ({ sire, dam }))
      );
      this.familyIds$ = combineLatest([
        this.horse$, this.horseService.V1GetFamiliesForHorse(this.horseID)
      ]).pipe(map(([horse, families]) => Array.from(new Set<string>([
        ...(horse?.family || []), ...families.map(family => family.id)
      ]))));

      // subscribe to horse observable to compute grouped accolades
      if (this.horseSub) {
        this.horseSub.unsubscribe();
      }
      this.horseSub = this.horse$.subscribe(horse => {
        if (horse?.name) this.titleService.setTitle(Strings.pageTitle(horse.name));

        if (horse && Array.isArray(horse.accolades) && horse.accolades.length) {
          const groups: { [year: string]: any[] } = {};
          horse.accolades.forEach((a: any) => {
            const y = a && a.year ? String(a.year) : 'Unknown';
            if (!groups[y]) groups[y] = [];
            groups[y].push(a);
          });
          // sort years descending
          this.groupedAccoladesKeys = Object.keys(groups).sort((a, b) => Number(b) - Number(a));
          this.groupedAccolades = groups;

          // also prepare a flat sorted list for simple rendering
          this.sortedAccolades = (horse.accolades || []).slice().sort((a: any, b: any) => (b.year || 0) - (a.year || 0));
        } else {
          this.groupedAccolades = {};
          this.groupedAccoladesKeys = [];
          this.sortedAccolades = [];
        }
        
        // Fetch birth years before rendering the progeny in chronological order.
        this.progenySubs.forEach(s => s.unsubscribe());
        this.progenySubs = [];
        this.progenyAccolades = [];
        this.sortedProgeny = [];
        this.progenyLoading = false;
        const ids = Array.isArray(horse?.progeny) ? horse.progeny.filter(Boolean) as string[] : [];
        if (ids.length) {
          this.progenyLoading = true;
          const sub = forkJoin(ids.map(pid => this.horseService.V1GetHorseById(pid).pipe(
            take(1),
            map(ph => ph ? { ...ph, id: pid } : null),
            catchError(() => of(null))
          ))).subscribe(foals => {
            this.progenyLoading = false;
            const sorted = foals.filter(Boolean).sort((a, b) => {
              const yearA = this.birthYear(a.year);
              const yearB = this.birthYear(b.year);
              return (yearA === yearB ? 0 : yearA - yearB) || String(a.name || '').localeCompare(String(b.name || ''));
            });
            this.sortedProgeny = sorted;
            this.progenyAccolades = sorted
              .filter(foal => Array.isArray(foal.accolades) && foal.accolades.length)
              .map(foal => ({ ...foal, accolades: foal.accolades.slice().sort((a: any, b: any) => (b.year || 0) - (a.year || 0)) }));
          });
          this.progenySubs.push(sub);
        }
      });

      this.images = this.horseService.V1GetImagesByHorseId(this.horseID).subscribe(images => {
        if (images !== undefined) {

          let index = 0;

          this.contentImages = images.map(item => {

            return ({
                Id: (index++).toString(), 
                PathToFullImg: item.downloadURL, 
                PathToThumbnail: item.downloadURL,
                Description: "",
                AltText: item.altText || item.description || `Horse gallery photo ${index}`
             })
          });

          this.contentReady = true;
        }
      });
    }
  }
  private birthYear(value: unknown): number {
    const year = Number(value);
    return Number.isFinite(year) && year > 0 ? year : Number.POSITIVE_INFINITY;
  }

}