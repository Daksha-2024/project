// import { NgModule } from '@angular/core';
// import { CommonModule } from '@angular/common';

// import { SharedRoutingModule } from './shared-routing.module';
// import { NavbarComponent } from './component/navbar/navbar.component';
// import { SidebarComponent } from './component/sidebar/sidebar.component';
// import { FooterComponent } from './component/footer/footer.component';


// @NgModule({
//   declarations: [
//     NavbarComponent,
//     SidebarComponent,
//     FooterComponent
//   ],
//   imports: [
//     CommonModule,
//     SharedRoutingModule
//   ]
// })
// export class SharedModule { }


// import { NgModule } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { NavbarComponent } from './component/navbar/navbar.component';
// import { SidebarComponent } from './component/sidebar/sidebar.component';
// import { FooterComponent } from './component/footer/footer.component';
// import { MaterialSharedModule } from './material/material-shared.module';

// @NgModule({
//   declarations: [
//     NavbarComponent,
//     SidebarComponent,
//     FooterComponent
//   ],
//   imports: [
//     CommonModule,
//     MaterialSharedModule
//   ],
//   exports: [
//     NavbarComponent,
//     SidebarComponent,
//     FooterComponent,
//     MaterialSharedModule
//   ]
// })
// export class SharedModule { }


import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router'; // <-- ADD THIS
import { NavbarComponent } from './component/navbar/navbar.component';
import { SidebarComponent } from './component/sidebar/sidebar.component';
import { FooterComponent } from './component/footer/footer.component';
import { MaterialSharedModule } from './material/material-shared.module';
import { AttachmentIconPipe } from '../pipes/attachment-icon.pipe';

@NgModule({
  declarations: [
    NavbarComponent,
    SidebarComponent,
    FooterComponent,
    AttachmentIconPipe
  ],
  imports: [
    CommonModule,
    MaterialSharedModule,
    RouterModule // <-- MUST import RouterModule
  ],
  exports: [
    NavbarComponent,
    SidebarComponent,
    FooterComponent,
    MaterialSharedModule,
    AttachmentIconPipe,
    RouterModule // <-- also export it so consuming modules know router directives
  ]
})
export class SharedModule { }
