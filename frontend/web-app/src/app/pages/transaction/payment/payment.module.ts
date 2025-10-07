import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms'; 
import { PaymentRoutingModule } from './payment-routing.module';
import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';
import { PaymentsingleComponent } from './paymentsingle/paymentsingle.component';

@NgModule({
  declarations: [
    PaymentsingleComponent
  ],
  imports: [
    CommonModule,
    PaymentRoutingModule,
    MaterialSharedModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class PaymentModule { }
