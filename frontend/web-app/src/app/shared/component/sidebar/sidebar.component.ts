import { Component } from '@angular/core';

interface NavGroup {
  label: string;
  icon?: string;
  expanded: boolean;
  children: { label: string; route: string }[];
}

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss']
})
export class SidebarComponent {

  navGroups: NavGroup[] = [
    {
      label: 'Home',
      icon: 'home',
      expanded: false,
      children: [
        { label: 'Home', route: '/home' },
        { label: 'Dashboard', route: '/dashboard' },
        { label: 'Analytics', route: '/analytics' }
      ]
    },
    {
      label: 'Master',
      icon: 'settings',
      expanded: false,
      children: [
        { label: 'Users', route: '/master/users' },
        { label: 'Country', route: '/master/country' }
      ]
    },
    {
      label: 'Reports',
      icon: 'bar_chart',
      expanded: false,
      children: [
        { label: 'Daybook', route: '/reports/daybook' },
        { label: 'Ledger', route: '/reports/ledger' },
        { label: 'Sub-Group Report', route: '/reports/subgroup' },
        { label: 'Group Report', route: '/reports/group' },
         { label: 'Trial Balance Report', route: '/reports/trialbalance' }
      ]
    },
    {
      label: 'Transactions',
      icon: 'receipt',
      expanded: false,
      children: [
        { label: 'Receipt', route: '/transaction/receiptsingle' },
        { label: 'Recipt List', route: '/transaction/receiptlist' },
        { label: 'Recipt Edit', route: '/transaction/receiptedit' },
         { label: 'Payment', route: '/transaction/paymentsingle' },
        { label: 'Payment List', route: '/transaction/paymentlist' },
        { label: 'Payment Edit', route: '/transaction/paymentedit' }
      ]
    },
     {
      label: 'Settings',
      icon: 'settings',
      expanded: false,
      children: [
         { label: 'Voucher Number', route: '/settings/vouchernumber' },
         { label: 'Voucher Number List', route: '/settings/vouchernumberlist' }
      ]
    },
  ];

  toggleGroup(group: NavGroup) {
    group.expanded = !group.expanded;
  }
}
