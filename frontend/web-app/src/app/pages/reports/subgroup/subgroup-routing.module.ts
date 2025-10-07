import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SubgroupComponent } from './subgroup/subgroup.component';
const routes: Routes = [
  { path: '', component: SubgroupComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SubgroupRoutingModule { }
