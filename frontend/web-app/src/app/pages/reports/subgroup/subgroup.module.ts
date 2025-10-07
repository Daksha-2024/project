import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';   // <-- add this

import { SubgroupRoutingModule } from './subgroup-routing.module';
import { SubgroupComponent } from './subgroup/subgroup.component';
import { MaterialSharedModule } from '../../../shared/material/material-shared.module';

@NgModule({
  declarations: [
    SubgroupComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    SubgroupRoutingModule,
    MaterialSharedModule,
  ]
})
export class SubgroupModule { }
