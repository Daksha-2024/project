import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TransactionComponent } from './transaction/transaction.component';
const routes: Routes = [
  {
        path: '',
        component: TransactionComponent,
        children: [
          {
            path: 'receiptsingle',
            loadChildren: () =>
              import('./receipt/receipt.module').then(m => m.ReceiptModule)
          },
           {
            path: 'receiptlist',
            loadChildren: () =>
              import('./receiptlist/receiptlist.module').then(m => m.ReceiptlistModule)
          },
           {
            path: 'receiptedit',
            loadChildren: () =>
              import('./receiptedit/receiptedit.module').then(m => m.ReceipteditModule)
          },
          {
            path: 'paymentsingle',
            loadChildren: () =>
              import('./payment/payment.module').then(m => m.PaymentModule)
          },
           {
            path: 'paymentlist',
            loadChildren: () =>
              import('./paymentlist/paymentlist.module').then(m => m.PaymentlistModule)
          },
           {
            path: 'paymentedit',
            loadChildren: () =>
              import('./paymentedit/paymentedit.module').then(m => m.PaymenteditModule)
          },
          { path: '', redirectTo: 'receiptsingle', pathMatch: 'full' } // default child
        ]
        }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TransactionRoutingModule { }
