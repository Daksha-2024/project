import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReceipteditComponent } from './receiptedit/receiptedit.component';

const routes: Routes = [
  { path: '', component: ReceipteditComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReceipteditRoutingModule { }
