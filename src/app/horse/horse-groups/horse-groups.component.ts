import { Component, Input, OnChanges, OnDestroy } from '@angular/core';
import { combineLatest, Subscription } from 'rxjs';
import { HorseService } from '../../shared/services/horse.service';

@Component({
  selector: 'app-horse-groups',
  templateUrl: './horse-groups.component.html',
  styleUrls: ['./horse-groups.component.scss']
})
export class HorseGroupsComponent implements OnChanges, OnDestroy {
  @Input() familyList: string[] = [];
  @Input() horseId = '';
  public horses: string[] = [];
  public loaded = false;
  private subscription?: Subscription;

  constructor(private horseService: HorseService) { }

  ngOnChanges(): void {
    this.subscription?.unsubscribe();
    this.horses = [];
    this.loaded = false;
    const ids = Array.from(new Set(this.familyList || []));
    if (!ids.length) { this.loaded = true; return; }
    this.subscription = combineLatest(ids.map(id => this.horseService.V1GetHorseFamilyGroupById(id)))
      .subscribe(families => {
        this.horses = Array.from(new Set<string>(families.reduce((members, family) =>
          members.concat(Array.isArray(family?.members) ? family.members : []), [])))
          .filter(id => !!id && id !== this.horseId);
        this.loaded = true;
      });
  }

  ngOnDestroy(): void { this.subscription?.unsubscribe(); }
}
