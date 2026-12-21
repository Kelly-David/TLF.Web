import { Component, Input } from '@angular/core';
import { V1Horse } from '../../shared/models/v1.model';

@Component({
  selector: 'app-horse-parents',
  templateUrl: './horse-parents.component.html',
  styleUrls: ['./horse-parents.component.scss']
})
export class HorseParentsComponent {
  @Input() horse!: V1Horse;

  public trackParent(_index: number, parent: { role: string }): string { return parent.role; }

  get parents() {
    const pedigree = this.horse.pedigree;
    return [
      { role: 'Sire', name: this.horse.sire || pedigree?.sire, image: this.horse.sireProfile,
        sire: pedigree?.gsiretop, dam: pedigree?.gdamtop },
      { role: 'Dam', name: this.horse.dam || pedigree?.dam, image: this.horse.damProfile,
        sire: pedigree?.gsirebtm, dam: pedigree?.gdambtm }
    ];
  }
}
