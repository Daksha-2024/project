import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { VouchernumberlistRoutingModule } from './vouchernumberlist-routing.module';
import { VouchernumberlistComponent } from './vouchernumberlist/vouchernumberlist.component';
import { FormsModule } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from 'src/app/shared/shared.module';
import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';

@NgModule({
  declarations: [
    VouchernumberlistComponent
  ],
  imports: [
    CommonModule,
    VouchernumberlistRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    SharedModule,
    MaterialSharedModule
  ]
})
export class VouchernumberlistModule { }
