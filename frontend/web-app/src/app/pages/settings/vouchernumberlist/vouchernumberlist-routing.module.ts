import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { VouchernumberlistComponent } from './vouchernumberlist/vouchernumberlist.component';

const routes: Routes = [
  { path: '', component: VouchernumberlistComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class VouchernumberlistRoutingModule { }
