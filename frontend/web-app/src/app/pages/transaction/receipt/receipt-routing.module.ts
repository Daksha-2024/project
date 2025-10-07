import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReceiptsingleComponent } from './receiptsingle/receiptsingle.component'; 
//import { ReceiptlistComponent } from './receiptlist/receiptlist.component';

const routes: Routes = [
   { path: '', component: ReceiptsingleComponent },
   //{ path: '', component: ReceiptlistComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReceiptRoutingModule { }
