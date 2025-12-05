import { Component, OnInit } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Image } from '../../shared/models/web.models';
import { Strings } from '../../shared/strings';

@Component({
	selector: 'app-farm',
	templateUrl: './farm.component.html',
	styleUrls: ['./farm.component.scss']
})
export class FarmComponent implements OnInit {

	public title!: string;
	public activeLink!: string;
	public routesToShow!: Array<string>;

	images = [
		{ Id: '0', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732675071_vizFQtjOwfEVAMBAX1DU_3.jpg?alt=media&token=29e85c15-b174-4695-9d1c-472fd44f545c', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732675071_vizFQtjOwfEVAMBAX1DU_3.jpg?alt=media&token=29e85c15-b174-4695-9d1c-472fd44f545c', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '1', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732565455_AXHc4xkChqNiWE9QEjuI_1.jpg?alt=media&token=94a1ca6d-bdb2-4c4f-81ba-4ecb55064839', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732565455_AXHc4xkChqNiWE9QEjuI_1.jpg?alt=media&token=94a1ca6d-bdb2-4c4f-81ba-4ecb55064839', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '3', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732459440_MPQyDWqrUk2zwbtLPQzb_2.jpg?alt=media&token=126cb69b-a788-4584-8ce8-d216d46f5da1', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732459440_MPQyDWqrUk2zwbtLPQzb_2.jpg?alt=media&token=126cb69b-a788-4584-8ce8-d216d46f5da1', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '4', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732830421_nDLWEhx2XlfCLHb9Cfyf_1.jpg?alt=media&token=2a515539-d05e-4302-846b-2d17dcff9fab', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605732830421_nDLWEhx2XlfCLHb9Cfyf_1.jpg?alt=media&token=2a515539-d05e-4302-846b-2d17dcff9fab', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '5', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605733338294_t4oZJ0kB0eYGCliWmFV4_3.jpg?alt=media&token=25391f88-ee16-48ea-a449-9bf3c6e2409c', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605733338294_t4oZJ0kB0eYGCliWmFV4_3.jpg?alt=media&token=25391f88-ee16-48ea-a449-9bf3c6e2409c', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '6', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605733497253__35A0874-L.jpg?alt=media&token=4c1b5370-b289-4034-a4e0-b0e35cc153f1', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/image%2F1605733497253__35A0874-L.jpg?alt=media&token=4c1b5370-b289-4034-a4e0-b0e35cc153f1', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '7', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/layout%2Flotto.jpg?alt=media&token=94300ccb-ccfc-40b5-a22b-8d42ec3b2a3e', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/layout%2Flotto.jpg?alt=media&token=94300ccb-ccfc-40b5-a22b-8d42ec3b2a3e', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '8', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/uploads%2F1GWun4uLKPUeNOs2HQna?alt=media&token=ff3611d4-63c6-4dec-9d1b-466ca65dd29b', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/uploads%2F1GWun4uLKPUeNOs2HQna?alt=media&token=ff3611d4-63c6-4dec-9d1b-466ca65dd29b', Description: '', AltText: 'Turra Lodge Farm' },
		{ Id: '9', PathToThumbnail: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/uploads%2F1WrIp3BaYx3rXOZSB9HG?alt=media&token=18f12c2b-fa1b-4736-984f-f7c9a6d79daf', PathToFullImg: 'https://firebasestorage.googleapis.com/v0/b/project-64c2c.appspot.com/o/uploads%2F1WrIp3BaYx3rXOZSB9HG?alt=media&token=18f12c2b-fa1b-4736-984f-f7c9a6d79daf', Description: '', AltText: 'Turra Lodge Farm' }
	] as Image[];

	constructor(
		private metaService: Meta,
		private titleService: Title
	) {
		this.title = Strings.titleOurFarm;
		this.activeLink = Strings.routeOurFarm;

		this.routesToShow = new Array<string>(
			Strings.routeOurFarm,
			Strings.routePygmyGoats, 
			);
	 }

	ngOnInit() {
		this.titleService.setTitle(this.title);

		this.metaService.updateTag({
			name: 'Description',
			content: `Turra Lodge Farm is a family owned and operated American miniature horse breeding program
      located in the south east of Ireland.
      The Kelly Family have owned and bred miniature horses since 2005. The farm is home to a small
      group of AMHA registered miniature horses, some of which are also registered with the AMHR or
      the BMHS.`});
	}

}
