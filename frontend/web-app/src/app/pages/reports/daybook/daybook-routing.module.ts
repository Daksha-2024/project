import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DaybookComponent } from './daybook/daybook.component';
import { DaybookMoreDialogComponent } from './daybook-more-dialog.component/DaybookMoreDialogComponent';
import { DaybookFilterDialogComponent } from './daybook.filter.dialog/daybook.filter.dialog.component';

const routes: Routes = [
  { path: '', component: DaybookComponent },
  { path: '', component: DaybookMoreDialogComponent },
  { path: '', component: DaybookFilterDialogComponent },

];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DaybookRoutingModule { }
