import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SettingsComponent } from './settings/settings.component';


const routes: Routes = [
   {
          path: '',
          component: SettingsComponent,
          children: [
            {
              path: 'vouchernumber',
              loadChildren: () =>
                import('./vouchernumber/vouchernumber.module').then(m => m.VouchernumberModule)
            },
            {
              path: 'vouchernumberlist',
              loadChildren: () =>
                import('./vouchernumberlist/vouchernumberlist.module').then(m => m.VouchernumberlistModule)
            },
             { path: '', redirectTo: 'vouchernumber', pathMatch: 'full' } // default child
          ]
   }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SettingsRoutingModule { }
