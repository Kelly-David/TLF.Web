import { trackPrerenderRead } from './prerender-readiness';
import { Injectable } from '@angular/core';
import { OrderByDirection } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { Strings } from '../strings';
import { FirestoreService } from './firestore.service';
import { take } from 'rxjs/operators';
import { V1Horse, V1HorseFamily } from '../models/v1.model';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class HorseService {

  constructor(
    private firestore: FirestoreService
  ) { }

  public GetFeaturedHorses(limit = 9): Observable<V1Horse[]> {
    // Sort the small featured selection locally to avoid requiring a composite index.
    return trackPrerenderRead(this.firestore.col<V1Horse>(Strings.V1horseCollection,
      ref => ref.where('featured', '==', true))
      .valueChanges({ idField: 'id' }), 'featured horses').pipe(
        map(horses => horses
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
          .slice(0, limit))
      );
  }

  public V1GetHorseById(horseId: string): Observable<any> {

    return this.firestore.doc$(`${Strings.V1horseCollection}/${horseId}`);
  }

  public V1GetHorsesByFilterType(type: string, sortField ='name' as string, sortOrder = 'asc' as string): Observable<any[]> {

    type      = type.toLowerCase();
    sortField = sortField.toLowerCase();

    let direction = ((sortOrder.toLowerCase() === 'asc') ? "asc" : "desc") as OrderByDirection;

    let result = this.firestore.col$(Strings.V1horseCollection, ref => ref
      .where('filter', 'array-contains', type)
      .orderBy(sortField, direction)) as Observable<any[]>;

    return result;
  }

  public V1GetHorseIdByRoute(route: string): Observable<{}> {

    return this.firestore.doc$(`${Strings.V1routeCollection}/${route}`);
  }

  public V1GetImagesByHorseId(horseId: string): Observable<any[]> {

    // valueChanges() doesn't include document IDs; use snapshotChanges() and map id into each doc
    const collection = this.firestore.col(`${Strings.V1fileCollection}/${horseId}/images`);
    return trackPrerenderRead<any[]>((collection as any).snapshotChanges(), `images/${horseId}`).pipe(
      map((actions: any[]) => actions.map(a => ({ id: a.payload.doc.id, ...(a.payload.doc.data() as any) })))
    ) as Observable<any[]>;
  }

  public V1GetProgenyByParentId(parentId: string): Observable<any> {

    return this.firestore.col$(`${Strings.V1progenyCollection}/${parentId}/progeny`);
  }

  public V1GetAccoladesByHorseId(horseId: string): Observable<{}> {
    return this.firestore.col$(`${Strings.V1accoladeCollection}/${horseId}/accolade`, ref => ref.orderBy('year'));
  }

  public V1GetHorseFamilyGroupById(id: string): Observable<any> {

    return this.firestore.doc$(`${Strings.V1groupCollection}/${id}`);
  }

  public horses(): Observable<any[]> {

    return this.firestore.col$(Strings.V1horseCollection, ref => ref.orderBy('name'));
  }

  public V1UpdateHorse(id: string, data: any) {

    return this.firestore.update(Strings.V1horseCollection, id, data).then(_ => {
    }).catch(error => {
      console.log(error);
    });
  }

  public async V1DeleteHorse(id: string, name: string) {

    try {
      const _ = await this.firestore.delete(Strings.V1horseCollection, id);
      this.firestore.delete(Strings.V1routeCollection, this.HorseNameAsRoute(name));
    } catch (error) {
      console.log(error);
    }
  }

  public async V1AddHorse(horse: V1Horse) {
    try {
      const _ = await this.firestore.set<V1Horse>(Strings.V1horseCollection, horse, horse.id!);
      let route = this.HorseNameAsRoute(horse.name!);
      let id = horse.id;
      this.firestore.set<any>(Strings.V1routeCollection, { route: route, id: id } as any, route);
    } catch (error) {
      console.log(error);
    }
  }

  public V1GetExpectedFoalsByYear(year: string): Observable<any> {

    return this.firestore.col$(`expected/${year}/breeding`, ref => ref.orderBy('month'));
  }

  public V2GetExpectedFoalsByYear(year: string): Observable<any> {
    return this.firestore.doc$(`breeding/${year}`);
  }

  public V1GetSalesHorses(): Observable<any[]> {

    return this.firestore.col$(Strings.V1salesCollection);
  }

  public V1GetFamilyCollection(): Observable<V1HorseFamily[]> {
    return trackPrerenderRead(this.firestore.col<V1HorseFamily>(Strings.V1groupCollection).valueChanges({ idField: 'id' }), 'families').pipe(
      map(families => families.sort((a, b) => (a.description || '').localeCompare(b.description || '')))
    );
  }

  public V1GetFamiliesForHorse(horseId: string): Observable<V1HorseFamily[]> {
    return trackPrerenderRead(this.firestore.col<V1HorseFamily>(Strings.V1groupCollection,
      ref => ref.where('members', 'array-contains', horseId)).valueChanges({ idField: 'id' }), `families/${horseId}`);
  }

  public async V1SaveFamily(id: string | null, description: string, members: string[]): Promise<string> {
    const name = description.trim();
    const memberIds = Array.from(new Set(members.filter(Boolean)));
    if (!name || !memberIds.length) throw new Error('A family needs a name and at least one horse.');
    const familyId = id || this.UniqueId();
    await this.firestore.doc<V1HorseFamily>(`${Strings.V1groupCollection}/${familyId}`).set({
      id: familyId, description: name, members: memberIds, updatedAt: this.firestore.timeStamp
    }, { merge: true });
    return familyId;
  }

  public V1GetAvailableHorses(): Observable<any[]> {
    // Query horses collection where available == true
    return this.firestore.col$(Strings.V1horseCollection, ref => ref.where('available', '==', true).orderBy('name')) as Observable<any[]>;
  }

  public V1GetSoldHorses(): Observable<any[]> {
    // Query horses collection where sold == true
    return this.firestore.col$(Strings.V1horseCollection, ref => ref.where('sold', '==', true).orderBy('name')) as Observable<any[]>;
  }

  public UniqueId(): string {
    return this.firestore.NewUid();
  }

  public Migrate() {

    const sourceId = "3fjOjFSDSuL4tKhiAB4M";

    const targetId = "0HFuOLCvhVQvUOj9KnoX";

    console.log("Migrating horseId: {{" + sourceId + "}} data to horseId: {{" + targetId + "}}.")

    this.firestore.doc$('horse/' + sourceId).pipe(take(1)).subscribe((data: any) =>
      {
        let horse = { pedigree: data.pedigree};
        this.V1UpdateHorse(targetId, horse)
      });

  }

  private HorseNameAsRoute(name: string) {
    return name
      .toLowerCase()
      .replace(/\s+/g, '-')           // Replace spaces with hyphens
      .replace(/[^a-z0-9\-]/g, '')    // Remove non-alphanumeric characters except hyphens
      .replace(/-+/g, '-');           // Replace multiple hyphens with a single hyphen
  }


}


