import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';   // <-- add this

import { TrialbalanceRoutingModule } from './trialbalance-routing.module';
import { TrialbalanceComponent } from './trialbalance/trialbalance.component';
import { MaterialSharedModule } from '../../../shared/material/material-shared.module';

@NgModule({
  declarations: [
    TrialbalanceComponent
  ],
  imports: [
    CommonModule,
    TrialbalanceRoutingModule,
    MaterialSharedModule,
    FormsModule
  ]
})
export class TrialbalanceModule { }
