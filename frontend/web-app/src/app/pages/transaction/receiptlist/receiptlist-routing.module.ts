import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReceiptlistComponent } from './receiptlist/receiptlist.component';

const routes: Routes = [
   { path: '', component: ReceiptlistComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReceiptlistRoutingModule { }
