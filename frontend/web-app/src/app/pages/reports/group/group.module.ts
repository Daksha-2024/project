import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { GroupRoutingModule } from './group-routing.module';
import { GroupComponent } from './group/group.component';
import { MaterialSharedModule } from '../../../shared/material/material-shared.module';


@NgModule({
  declarations: [
    GroupComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    GroupRoutingModule,
    MaterialSharedModule
  ]
})
export class GroupModule { }
