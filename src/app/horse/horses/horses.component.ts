import { Component, Input, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { ViewService } from 'src/app/shared/services/view.service';
import { Strings } from 'src/app/shared/strings';

@Component({
	selector: 'app-horses',
	templateUrl: './horses.component.html',
	styleUrls: ['./horses.component.scss']
})
export class HorsesComponent implements OnInit {

  @Input() embedded = false;

  public readonly filters = [
    { value: 'breeding', label: 'Breeding' },
    { value: 'stallion', label: 'Stallions & Colts' },
    { value: 'mare', label: 'Mares & Fillies' },
    { value: 'foal', label: 'Foals' },
    { value: 'reference', label: 'Reference' }
  ];

 	public filter = 'breeding' as string;
 	public title = 'Our Horses' as string;

	// session storage key for remembering the selected filter
	private readonly FILTER_KEY = 'horses.filter';

	constructor(
		private viewService: ViewService,
		private metaService: Meta,
		private titleService: Title,
		private route: ActivatedRoute,
		private router: Router) { }

	ngOnInit(): void {
		// Embedded collections keep the home page metadata and start on Breeding.
		if (this.embedded) return;

		// If navigation requested a reset (via query param or history state), clear the stored filter
		const qp = this.route.snapshot.queryParams || {};
		const historyState = (window && (window as any).history && (window as any).history.state) || {};
		if (qp.resetFilter === '1' || qp.resetFilter === 'true' || historyState.resetFilter === true) {
			this.resetFilter();
		} else {
			// restore previously selected filter (if any)
			try {
				const saved = this.readSavedFilter();
				if (saved) this.filter = saved;
			} catch (err) {
				// ignore storage errors
				console.debug('Could not read saved filter', err);
			}
		}

		this.titleService.setTitle('Our Horses');

		this.metaService.updateTag({
			name: Strings.metaDataName,
			content: Strings.metaDataContent
		});

		this.viewService.SetViewTitle(this.title);
	}

	public filterHorseList(param: string) {
 		this.filter = param;
		if (!this.embedded) {
			try { this.saveFilter(param); } catch (err) { console.debug('Could not save filter', err); }
		}
 	}

	/**
	 * Reset the saved filter and set to default.
	 */
	private resetFilter() {
		try { sessionStorage.removeItem(this.FILTER_KEY); } catch (err) { }
		try { localStorage.removeItem(this.FILTER_KEY); } catch (err) { }
		this.filter = 'breeding';

		// remove any resetFilter flag from history.state so "Back" navigation doesn't keep forcing a reset
		try {
			if (window && (window as any).history && (window as any).history.state) {
				const hs = (window as any).history.state;
				if (hs && hs.resetFilter) {
					const newState = Object.assign({}, hs);
					delete newState.resetFilter;
					history.replaceState(newState, document.title);
				}
			}
		} catch (err) {
			// ignore errors modifying history
		}
	}

	// Read saved filter: try sessionStorage first, then localStorage
	private readSavedFilter(): string | null {
		try {
			if (typeof sessionStorage !== 'undefined') {
				const v = sessionStorage.getItem(this.FILTER_KEY);
				if (v) return v;
			}
		} catch (err) {
			// ignore
		}
		try {
			if (typeof localStorage !== 'undefined') {
				const v = localStorage.getItem(this.FILTER_KEY);
				if (v) return v;
			}
		} catch (err) {
			// ignore
		}
		return null;
	}

	// Save filter into sessionStorage when available, otherwise localStorage
	private saveFilter(val: string) {
		try {
			if (typeof sessionStorage !== 'undefined') {
				sessionStorage.setItem(this.FILTER_KEY, val);
				return;
			}
		} catch (err) {
			// ignore
		}
		try {
			if (typeof localStorage !== 'undefined') {
				localStorage.setItem(this.FILTER_KEY, val);
			}
		} catch (err) {
			// ignore
		}
	}

}