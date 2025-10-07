import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms'; 

import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';
import { ReceiptlistRoutingModule } from './receiptlist-routing.module';
import { ReceiptlistComponent } from './receiptlist/receiptlist.component';
import { SharedModule } from 'src/app/shared/shared.module';

@NgModule({
  declarations: [
    ReceiptlistComponent,
  ],
  imports: [
    CommonModule,
    ReceiptlistRoutingModule,
    MaterialSharedModule,
    FormsModule,
    ReactiveFormsModule, 
    SharedModule
  ]
})
export class ReceiptlistModule { }
