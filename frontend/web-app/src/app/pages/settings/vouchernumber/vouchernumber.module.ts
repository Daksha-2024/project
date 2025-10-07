import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms'; 

import { VouchernumberRoutingModule } from './vouchernumber-routing.module';
import { VouchernumberComponent } from './vouchernumber/vouchernumber.component';
import { SharedModule } from 'src/app/shared/shared.module';

@NgModule({
  declarations: [
    VouchernumberComponent
  ],
  imports: [
    CommonModule,
    VouchernumberRoutingModule,
    FormsModule,
    ReactiveFormsModule, 
    SharedModule
  ]
})
export class VouchernumberModule { }
