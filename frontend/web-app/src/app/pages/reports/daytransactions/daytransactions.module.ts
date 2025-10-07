import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DaytransactionsRoutingModule } from './daytransactions-routing.module';
import { DaytransactionsComponent } from './daytransactions/daytransactions.component';


@NgModule({
  declarations: [
    DaytransactionsComponent
  ],
  imports: [
    CommonModule,
    DaytransactionsRoutingModule
  ]
})
export class DaytransactionsModule { }
