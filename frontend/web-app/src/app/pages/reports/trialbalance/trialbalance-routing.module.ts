import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TrialbalanceComponent } from './trialbalance/trialbalance.component';
const routes: Routes = [
  { path: '', component: TrialbalanceComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TrialbalanceRoutingModule { }
