import { Component, Input } from '@angular/core';
import { V1Horse } from '../../shared/models/v1.model';

type Accolade = { year?: number; description?: string };

@Component({
  selector: 'app-horse-accolades',
  templateUrl: './horse-accolades.component.html',
  styleUrls: ['./horse-accolades.component.scss']
})
export class HorseAccoladesComponent {
  @Input() horse!: V1Horse;
  @Input() accolades: Accolade[] = [];
  @Input() progeny: V1Horse[] = [];

  horseRoute(name: string = ''): string {
    return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
  }
}
