import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationBarComponent } from './navigation-bar/navigation-bar.component';
import { SharedModule } from '../shared/shared.module';
import { FooterComponent } from './footer/footer.component';
import { LoadingIndicatorComponent } from './loading-indicator/loading-indicator.component';

@NgModule({
  declarations: [
    NavigationBarComponent,
    FooterComponent,
    LoadingIndicatorComponent,
  ],
  imports: [
    CommonModule,
    SharedModule,
  ],
  exports: [
    NavigationBarComponent,
    FooterComponent,
    LoadingIndicatorComponent
  ]
})
export class NavigationModule { }
