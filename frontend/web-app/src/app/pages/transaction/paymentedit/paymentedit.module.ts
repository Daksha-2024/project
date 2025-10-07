import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PaymenteditRoutingModule } from './paymentedit-routing.module';
import { PaymenteditComponent } from './paymentedit/paymentedit.component';
import { SharedModule } from 'src/app/shared/shared.module';
import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';
@NgModule({
  declarations: [
    PaymenteditComponent
  ],
  imports: [
    CommonModule,
    PaymenteditRoutingModule,
    SharedModule,
    MaterialSharedModule
  ]
})
export class PaymenteditModule { }
