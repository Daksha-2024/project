// import { NgModule } from '@angular/core';
// import { RouterModule, Routes } from '@angular/router';

// const routes: Routes = [];

// @NgModule({
//   imports: [RouterModule.forChild(routes)],
//   exports: [RouterModule]
// })
// export class MasterRoutingModule { }
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MasterComponent } from '../master/master/master.component';

const routes: Routes = [
  {
    path: '',
    component: MasterComponent,
    children: [
      {
        path: 'users',
        loadChildren: () =>
          import('../master/users/users.module').then(m => m.UsersModule)
      },
      {
        path: 'country',
        loadChildren: () =>
          import('../master/country/country.module').then(m => m.CountryModule)
      },
      { path: '', redirectTo: 'users', pathMatch: 'full' } // default child
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class MasterRoutingModule { }
