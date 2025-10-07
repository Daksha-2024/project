// import { NgModule } from '@angular/core';
// import { CommonModule } from '@angular/common';

// import { MainLayoutRoutingModule } from './main-layout-routing.module';
// import { MainLayoutComponent } from './main-layout/main-layout.component';


// @NgModule({
//   declarations: [
//     MainLayoutComponent
//   ],
//   imports: [
//     CommonModule,
//     MainLayoutRoutingModule
//   ]
// })
// export class MainLayoutModule { }
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { MainLayoutRoutingModule } from './main-layout-routing.module';
import { MainLayoutComponent } from './main-layout/main-layout.component';
import { SharedModule } from '../../shared/shared.module';

@NgModule({
  declarations: [MainLayoutComponent],
  imports: [
    CommonModule,
    RouterModule,
    MainLayoutRoutingModule,
    SharedModule
  ]
})
export class MainLayoutModule { }
