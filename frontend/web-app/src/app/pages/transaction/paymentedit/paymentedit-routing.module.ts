import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PaymenteditComponent } from './paymentedit/paymentedit.component';

const routes: Routes = [
  { path: '', component: PaymenteditComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PaymenteditRoutingModule { }
