// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-main-layout',
//   templateUrl: './main-layout.component.html',
//   styleUrls: ['./main-layout.component.scss']
// })
// export class MainLayoutComponent {

// }
import { Component, OnInit, ViewChild } from '@angular/core';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatSidenav } from '@angular/material/sidenav';

@Component({
  selector: 'app-main-layout',
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.scss']
})
export class MainLayoutComponent implements OnInit {
  isMobile = false;

  @ViewChild('sidenav') sidenav!: MatSidenav;

  constructor(private breakpointObserver: BreakpointObserver) {}

  ngOnInit(): void {
    // Watch screen size
    this.breakpointObserver.observe([Breakpoints.Handset])
      .subscribe(result => {
        this.isMobile = result.matches;

        // auto-close if switching to mobile
        if (this.isMobile) {
          this.sidenav.close();
        } else {
          this.sidenav.open();
        }
      });
  }

  toggleSidebar(): void {
    this.sidenav.toggle();
  }
}
