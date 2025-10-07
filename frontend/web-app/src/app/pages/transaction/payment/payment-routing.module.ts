import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PaymentsingleComponent} from './paymentsingle/paymentsingle.component';

const routes: Routes = [
  { path: '', component: PaymentsingleComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PaymentRoutingModule { }
