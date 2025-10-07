import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';   // <-- add this

import { LedgerRoutingModule } from './ledger-routing.module';
import { LedgerComponent } from './ledger/ledger.component';
import { MaterialSharedModule } from '../../../shared/material/material-shared.module';
//import { DaybookMoreDialogComponent } from '../daybook/daybook-more-dialog.component/DaybookMoreDialogComponent';

@NgModule({
  declarations: [
    LedgerComponent,
  //  DaybookMoreDialogComponent,
  ],
  imports: [
    CommonModule,
    LedgerRoutingModule,
     MaterialSharedModule,
    FormsModule, 
  ]
})
export class LedgerModule { }
