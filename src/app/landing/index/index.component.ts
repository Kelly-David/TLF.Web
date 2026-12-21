import { Component, OnInit } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Observable } from 'rxjs';
import { ViewService } from '../../shared/services/view.service';
import { Strings } from '../../shared/strings';
import { HorseService } from '../../shared/services/horse.service';
import { map } from 'rxjs/operators';
import { Router } from '@angular/router';
import { trackPrerenderRead } from '../../shared/services/prerender-readiness';

const photo = (file: string, token: string) =>
	`https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/uploads%2F${file}?alt=media&token=${token}`;

/** Horses shown on the home page. Change these to feature different horses. */
export const FEATURED_HORSES = [
	{ route: 'tlf-marvel', badge: 'Stallion', name: 'TLF Marvel', details: '2021 · Bay', image: photo('UAqIjWCOYXZzChaSrdqo', '83f28205-9c50-42d3-9e80-5dd7fedc0949') },
	{ route: 'tlf-maeva', badge: 'Show filly', name: 'TLF Maeva', details: '2025 · Silver Dapple', image: photo('9AOAOuzpnvdM7OJN2FD4', 'cafd06c7-78f7-4bec-b81f-7e99a3dbccd2') },
	{ route: 'alliance-boleros-bella-luna', badge: 'Broodmare', name: 'Alliance Boleros Bella Luna', details: '2014 · Sorrel Pinto', image: photo('8MUzwMERzVUDLw5LmbWw', 'ec1511f3-6f73-4925-8a23-45ba13d59942') },
];

@Component({
	selector: 'app-index',
	templateUrl: './index.component.html',
	styleUrls: ['./index.component.scss']
})
export class IndexComponent implements OnInit {

	public pathToHeader = '../../../assets/layout/index-header.jpg' as string;
	public featured$!: Observable<any>;
	public title!: string;
	public activeLink!: string;
	public routesToShow!: Array<string>;
	public availableCount$!: Observable<number>;

	// The hero photo is mirrored in CSS on purpose.
	public readonly heroImage = photo('1GWun4uLKPUeNOs2HQna', 'ff3611d4-63c6-4dec-9d1b-466ca65dd29b');
	public readonly tiles = {
		horses: photo('Q1XEEopulMtYhD2Caujy', '1092c3f3-37cf-4732-a20e-552579adcda1'),
		sales: photo('UQ4Gawy0LY9XAdM7Bfso', '335bf540-ed6e-4ded-a5f4-053ad6771ecc'),
		showing: photo('f94VxTPw4yKlNlSsu2QS', '57cd800e-d8d5-46d8-95ba-384ec3791a29'),
	};
	public readonly featured = FEATURED_HORSES;
	public readonly about = { route: 'exquisite-boleros-evangelista', name: 'Exquisite Boleros Evangelista', image: photo('Ib5MLyhiqm6ABdkDfCQn', '4dca36fa-2b91-4788-b352-1bafe6a758d9') };


	constructor(
		public viewService: ViewService,
		public titleService: Title,
		public metaService: Meta,
		public horseService: HorseService,
		private router: Router
	) {
		this.title = Strings.titleIndex;
	 }

	ngOnInit() {

		this.titleService.setTitle('Turra Lodge Farm | American Miniature Horses');
 
		this.metaService.updateTag({
			name: Strings.metaDataName,
			content: Strings.metaDataContent 
		});

		/// Hide the title
		this.viewService.SetViewTitle('');

		this.availableCount$ = trackPrerenderRead(this.horseService.V1GetAvailableHorses(), 'available horses').pipe(map(horses => horses.length));

	}

	// Same behaviour as the navbar's Our Horses link: start on the default filter.
	openHorses(event: Event) {
		event.preventDefault();
		this.router.navigate(['/horses'], { state: { resetFilter: true } });
	}

}
