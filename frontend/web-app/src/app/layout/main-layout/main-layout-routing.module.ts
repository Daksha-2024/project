import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MainLayoutComponent } from './main-layout/main-layout.component';

const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      {
        path: 'home',
        loadChildren: () =>
          import('../../pages/home/home.module').then(m => m.HomeModule)
      },
      {
        path: 'master',
        loadChildren: () =>
          import('../../pages/master/master.module').then(m => m.MasterModule)
      },
      {
        path: 'reports',
        loadChildren: () =>
          import('../../pages/reports/reports.module').then(m => m.ReportsModule)
      },
      {
        path: 'transaction',
        loadChildren: () =>
          import('../../pages/transaction/transaction.module').then(m => m.TransactionModule)
      },
       {
        path: 'settings',
        loadChildren: () =>
          import('../../pages/settings/settings.module').then(m => m.SettingsModule)
      },
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class MainLayoutRoutingModule { }
