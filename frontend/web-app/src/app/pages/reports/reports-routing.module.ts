import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReportsComponent } from './reports/reports.component';

const routes: Routes = [
  {
      path: '',
      component: ReportsComponent,
      children: [
        {
          path: 'daybook',
          loadChildren: () =>
            import('./daybook/daybook.module').then(m => m.DaybookModule)
        },
        {
          path: 'ledger',
           loadChildren: () =>
            import('./ledger/ledger.module').then(m => m.LedgerModule)

        },
        {
          path: 'daytransactions',
           loadChildren: () =>
            import('./daytransactions/daytransactions.module').then(m => m.DaytransactionsModule)

        },
        {
          path:'group',
           loadChildren: () =>
            import('./group/group.module').then(m => m.GroupModule)
        },
         {
          path:'subgroup',
           loadChildren: () =>
            import('./subgroup/subgroup.module').then(m => m.SubgroupModule)
        },
          {
          path:'trialbalance',
           loadChildren: () =>
            import('./trialbalance/trialbalance.module').then(m => m.TrialbalanceModule)
        },

        { path: '', redirectTo: 'daybook', pathMatch: 'full' } // default child
      ]
    }
  ];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReportsRoutingModule { }
