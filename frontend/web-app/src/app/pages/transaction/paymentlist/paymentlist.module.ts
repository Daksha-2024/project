import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms'; 


import { PaymentlistRoutingModule } from './paymentlist-routing.module';
import { PaymentlistComponent } from './paymentlist/paymentlist.component';
import { SharedModule } from 'src/app/shared/shared.module';
import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';
@NgModule({
  declarations: [
    PaymentlistComponent
  ],
  imports: [
    CommonModule,
    PaymentlistRoutingModule,
     MaterialSharedModule,
    FormsModule,
    ReactiveFormsModule, 
    SharedModule
  ]
})
export class PaymentlistModule { }
