import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';   // <-- add this

import { DaybookRoutingModule } from './daybook-routing.module';
import { DaybookComponent } from './daybook/daybook.component';
import { MaterialSharedModule } from '../../../shared/material/material-shared.module';
import { DaybookMoreDialogComponent } from './daybook-more-dialog.component/DaybookMoreDialogComponent';
import { DaybookFilterDialogComponent } from './daybook.filter.dialog/daybook.filter.dialog.component';


@NgModule({
  declarations: [
    DaybookComponent,
    DaybookMoreDialogComponent,
    DaybookFilterDialogComponent
  ],
  imports: [
    CommonModule,
    FormsModule,  // <-- add this
    DaybookRoutingModule,
    MaterialSharedModule
  ]
})
export class DaybookModule { }
