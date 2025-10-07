// import { NgModule } from '@angular/core';
// import { RouterModule, Routes } from '@angular/router';

// const routes: Routes = [
//   {
//     path: 'users',
//     loadChildren: () =>
//       import('./pages/master/users/users.module').then(m => m.UsersModule)
//   },
//   { path: '', redirectTo: '/users', pathMatch: 'full' }, // Default route
//   { path: '**', redirectTo: '/users' } // Wildcard fallback
// ];

// @NgModule({
//   imports: [RouterModule.forRoot(routes)],
//   exports: [RouterModule]
// })
// export class AppRoutingModule { }



// import { NgModule } from '@angular/core';
// import { RouterModule, Routes } from '@angular/router';

// const routes: Routes = [
//   {
//     path: '',
//     loadChildren: () =>
//       import('./pages/home/home.module').then(m => m.HomeModule) // initial home page
//   },
//   {
//     path: 'master',
//     loadChildren: () =>
//       import('./pages/master/master.module').then(m => m.MasterModule) // master module
//   },
//   { path: '**', redirectTo: '' } // fallback to home
// ];

// @NgModule({
//   imports: [RouterModule.forRoot(routes)],
//   exports: [RouterModule]
// })
// export class AppRoutingModule { }



import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('./layout/main-layout/main-layout.module').then(m => m.MainLayoutModule)
  },
  {
    path: 'auth',
    loadChildren: () =>
      import('./layout/auth-layout/auth-layout.module').then(m => m.AuthLayoutModule)
  },
  { path: '**', redirectTo: '' } // fallback to main layout
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
