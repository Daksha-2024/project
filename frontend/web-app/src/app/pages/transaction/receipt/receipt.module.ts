import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms';   // <-- add this

import { ReceiptRoutingModule } from './receipt-routing.module';
import { ReceiptsingleComponent } from './receiptsingle/receiptsingle.component';
import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';


@NgModule({
  declarations: [
    ReceiptsingleComponent,
  ],
  imports: [
    CommonModule,
    ReceiptRoutingModule,
    FormsModule,
    MaterialSharedModule,
    ReactiveFormsModule,   // ✅ required for formGroup
  ]
})
export class ReceiptModule { }
