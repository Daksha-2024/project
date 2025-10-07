import { Component, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog'; // ✅ Import MatDialog
import { MAT_DATE_FORMATS, DateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';
import { AppDateAdapter } from '../../../../shared/helpers/date-adapter';
import { MatSort } from '@angular/material/sort';
import { MatSnackBar } from '@angular/material/snack-bar';

import { DaybookService } from '../../../../services/daybook.service';
import { GeneralService } from 'src/app/services/general.service';
import { FinancialYearService } from '../../../../services/financial-year.service';
import { VoucherTypeService } from '../../../../services/voucher-type.service';
import { DaybookMoreDialogComponent } from '../daybook-more-dialog.component/DaybookMoreDialogComponent'; // ✅ Import your dialog
//import { DaybookFilterDialogComponent } from '../daybook.filter.dialog/daybook.filter.dialog.component';

// export const MY_DATE_FORMATS = {
//   parse: {
//     dateInput: 'YYYY-MM-DD',
//   },
//   display: {
//     dateInput: 'input',
//     monthYearLabel: 'MMM YYYY',
//     dateA11yLabel: 'LL',
//     monthYearA11yLabel: 'MMMM YYYY',
//   },
// };

export const MY_DATE_FORMATS = {
  parse: {
    dateInput: 'DD/MM/YYYY', // expect input in dd/MM/yyyy
  },
  display: {
    dateInput: 'input',      // use our custom adapter output
    monthYearLabel: 'MMM YYYY',
    dateA11yLabel: 'DD/MM/YYYY',
    monthYearA11yLabel: 'MMMM YYYY',
  },
};

@Component({
  selector: 'app-daybook',
  templateUrl: './daybook.component.html',
  styleUrls: ['./daybook.component.scss'],
  providers: [
    { provide: DateAdapter, useClass: AppDateAdapter, deps: [MAT_DATE_LOCALE] },
    { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS }
  ]
})

export class DaybookComponent implements OnInit {
  financialYears: any[] = [];
  voucherTypes: any[] = [];
  records: any[] = [];
  isLoading = true; // start as true

  filters: {
    financial_year_id: number | null;
    date_from: Date | null;
    date_to: Date | null;
    voucher_type_id: number | null;
  } = {
      financial_year_id: null,
      date_from: null,
      date_to: null,
      voucher_type_id: null
    };


  displayedColumns: string[] = [
    'transaction_date',
    'ledger_name',
    'voucher_number',
    'transaction_narration',
    'debit_amount',
    'credit_amount',
    'attachment'
  ];
  dataSource = new MatTableDataSource<any>([]);
  totalDebit: number = 0;
  totalCredit: number = 0;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private daybookService: DaybookService,
    private generalService: GeneralService,
    private fyService: FinancialYearService,
    private vtService: VoucherTypeService,
    private dateAdapter: DateAdapter<any>,
    private snackBar: MatSnackBar,
    private dialog: MatDialog  // ✅ Add here
  ) { }

  ngOnInit(): void {
    this.dataSource.filterPredicate = (data: any, filter: string) => {
      const searchStr = filter.toLowerCase();
      return Object.keys(data).some(key => String(data[key]).toLowerCase().includes(searchStr));

    };
    this.loadFinancialYears();
    this.loadVoucherTypes();
    this.dateAdapter.setLocale('en-GB'); // dd/MM/yyyy
  }

  // ------------------ Open More Dialog ------------------
  openMoreDialog() {
    const dialogRef = this.dialog.open(DaybookMoreDialogComponent, {
      width: '400px',
      data: { filters: this.filters }  // pass current filters to dialog
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('Dialog closed', result);
    });
  }

  //   openFilterDialog() {
  //   this.dialog.open(DaybookFilterDialogComponent, {
  //     width: '90%',
  //     maxWidth: '500px',
  //     data: { filters: { ...this.filters } } // pass current filters
  //   }).afterClosed().subscribe(result => {
  //     if (result) {
  //       this.filters = result;
  //       this.applyFilters();
  //     }
  //   });
  // }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

  }
  loadFinancialYears() {
    this.fyService.getFinancialYears().subscribe({
      next: (res) => {
        this.financialYears = res;
        this.setInitialFilters();
        this.fetchDaybook();
      },
      // error: (err) => console.error('FY fetch error:', err)
      error: (err) => this.handleError(err, 'Failed to fetch Financial Years')
    });
  }

  private setInitialFilters() {
    const today = new Date();
    const currentFY = this.financialYears.find(fy =>
      new Date(fy.start_date) <= today && new Date(fy.end_date) >= today);
    this.filters.financial_year_id = currentFY ? currentFY.financial_year_id : null;
    this.filters.date_from = today;
    this.filters.date_to = today;
    this.filters.voucher_type_id = null;
  }

  private handleError(err: any, msg: string) {
    console.error(msg, err);
    this.snackBar.open(msg, 'Close', {
      duration: 3000,
      panelClass: ['error-snackbar'],
      horizontalPosition: 'center',   // 'start' | 'center' | 'end' | 'left' | 'right'
      verticalPosition: 'top'    ,    // 'top' | 'bottom'
      
    });
  }

  private handleSuccess(msg: string) {
    this.snackBar.open(msg, 'OK', {
      duration: 2000,
      panelClass: ['success-snackbar'],
      horizontalPosition: 'center',
      verticalPosition: 'top'
    });

  }
  loadVoucherTypes() {
    this.vtService.getVoucherTypes().subscribe({
      next: (res) => this.voucherTypes = res,
      error: (err) => this.handleError(err, 'Failed to fetch Voucher Types')
    });

  }

  // fetchDaybook(pageIndex = 0, pageSize = 25) {
  //   this.daybookService.getDaybook({ ...this.filters, offset: pageIndex * pageSize, limit: pageSize }).subscribe({
  //     next: (res) => {
  //       this.records = res;
  //       this.dataSource.data = res;
  //       this.calculateTotals();
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       // console.error('Daybook fetch error:', err);
  //       this.handleError(err, 'Failed to fetch Daybook records');
  //       this.isLoading = false;
  //     }
  //   });
  // }

  fetchDaybook(pageIndex = 0, pageSize = 25) {
  this.daybookService.getDaybook({ ...this.filters, offset: pageIndex * pageSize, limit: pageSize }).subscribe({
    next: (res) => {
      // Track the last seen voucher number
      let lastVoucher: string | number | null = null;

      // Map the records to include a flag whether to show date
      this.records = res.map(row => {
        const showDate = row.voucher_number !== lastVoucher;
        lastVoucher = row.voucher_number;
        return { ...row, showDate };
      });

      this.dataSource.data = this.records;
      this.calculateTotals();
      this.isLoading = false;
    },
    error: (err) => {
      this.handleError(err, 'Failed to fetch Daybook records');
      this.isLoading = false;
    }
  });
}


  calculateTotals() {
    this.totalDebit = this.records.reduce((sum, r) => sum + Number(r.debit_amount || 0), 0);
    this.totalCredit = this.records.reduce((sum, r) => sum + Number(r.credit_amount || 0), 0);
  }

  applyFilters() {
    this.fetchDaybook();
    this.handleSuccess('Filters applied successfully');
  }
  applySearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.dataSource.filter = input.value.trim().toLowerCase();
    this.calculateFilteredTotals();
  }

  calculateFilteredTotals() {
    this.totalDebit = this.dataSource.filteredData.reduce((s, r) => s + Number(r.debit_amount || 0), 0);
    this.totalCredit = this.dataSource.filteredData.reduce((s, r) => s + Number(r.credit_amount || 0), 0);
  }

  resetFilters() {
    const today = new Date();
    const currentFY = this.financialYears.find(fy =>
    new Date(fy.start_date) <= today && new Date(fy.end_date) >= today);
    this.filters.financial_year_id = currentFY ? currentFY.financial_year_id : null;
    this.filters.date_from = today;
    this.filters.date_to = today;
    this.filters.voucher_type_id = null;
    this.dataSource.data = [];
    this.totalDebit = 0;
    this.totalCredit = 0;
    this.fetchDaybook();
    this.handleSuccess('Filters reset');
  }

  onFinancialYearChange(financialYearId: number | null) {
    if (financialYearId) {
      // ✅ Specific financial year selected
      const selectedFY = this.financialYears.find(
        fy => fy.financial_year_id === financialYearId
      );
      if (selectedFY) {
        this.filters.date_from = new Date(selectedFY.start_date);
        this.filters.date_to = new Date(selectedFY.end_date);
        this.filters.date_to.setHours(23, 59, 59, 999); // ✅ include full end date
      }
      this.applyFilters();
    } else {
      // ✅ "All" selected → ask backend for min/max transaction dates
      this.generalService.getTransactionDateRange().subscribe(range => {
        if (range?.earliest) {
          this.filters.date_from = new Date(range.earliest);
        } else {
          this.filters.date_from = new Date(); // fallback to today
        }
        if (range?.latest) {
          const latest = new Date(range.latest);
          latest.setHours(23, 59, 59, 999);   // ✅ include the whole day
          this.filters.date_to = latest;
        } else {
          this.filters.date_to = new Date();
          this.filters.date_to.setHours(23, 59, 59, 999);
        }
        console.log('All Mode → From:', this.filters.date_from, 'To:', this.filters.date_to);

        this.applyFilters();
      });
    }
  }
}
