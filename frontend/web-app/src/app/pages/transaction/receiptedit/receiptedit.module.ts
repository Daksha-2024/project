import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule,ReactiveFormsModule  } from '@angular/forms';

import { MaterialSharedModule } from 'src/app/shared/material/material-shared.module';
import { ReceipteditRoutingModule } from './receiptedit-routing.module';
import { ReceipteditComponent } from './receiptedit/receiptedit.component';
import { SharedModule } from 'src/app/shared/shared.module';

@NgModule({
  declarations: [
    ReceipteditComponent,
  ],
  imports: [
    CommonModule,
    ReceipteditRoutingModule,
    MaterialSharedModule,
    FormsModule,
    ReactiveFormsModule, 
    SharedModule
  ]
})
export class ReceipteditModule { }
