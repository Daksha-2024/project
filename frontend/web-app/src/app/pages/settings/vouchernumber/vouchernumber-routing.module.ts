import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { VouchernumberComponent} from './vouchernumber/vouchernumber.component';

const routes: Routes = [
  { path: '', component: VouchernumberComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class VouchernumberRoutingModule { }
