// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-receiptlist',
//   templateUrl: './receiptlist.component.html',
//   styleUrls: ['./receiptlist.component.scss']
// })
// export class ReceiptlistComponent {

// }

import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { ReceiptSingleService } from '../../../../services/receipt-single.service';
import { HttpClient } from '@angular/common/http';
import { GeneralService } from 'src/app/services/general.service';
import { FinancialYearService } from '../../../../services/financial-year.service';
import { Router } from '@angular/router';
@Component({
  selector: 'app-receiptlist',
  templateUrl: './receiptlist.component.html',
  styleUrls: ['./receiptlist.component.scss']
})
export class ReceiptlistComponent implements OnInit, AfterViewInit {
  records: any[] = [];
  displayedColumns: string[] = [
    'transaction_date',
    'voucher_number',
    'ledger_name',
    'transaction_narration',
    'debit_amount',
    'credit_amount',
    'attachment'
  ];
  dataSource = new MatTableDataSource<any>([]);
  totalDebit: number = 0;
  totalCredit: number = 0;
  isLoading = false;
   attachments: any[] = [];  // ✅ add this line
   

  filters: any = {
    financial_year_id: 0,
    date_from: null,
    date_to: null,
    search: '',
    limit: 25,
    offset: 0
  };

  financialYears: any[] = [];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private receiptService: ReceiptSingleService,
    private fyService: FinancialYearService,
    private generalService: GeneralService,
    private http: HttpClient,
     private router: Router   // 🔹 add router
  ) {}

  ngOnInit(): void {
    this.loadReceiptData(this.paginator?.pageIndex || 0, this.paginator?.pageSize || 25);

    this.loadFinancialYears();
    this.loadReceiptData();
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

    this.paginator.page.subscribe(() => {
  this.loadReceiptData(this.paginator.pageIndex, this.paginator.pageSize);
});

  }

  loadFinancialYears() {
     this.fyService.getFinancialYears().subscribe(res => {
      this.financialYears = res;
       this.setInitialFilters();
       this.loadReceiptData();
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


loadReceiptData(pageIndex = 0, pageSize = 25) {
  this.isLoading = true;

  this.receiptService.getReceiptList({
    ...this.filters,
    offset: pageIndex * pageSize,
    limit: pageSize
  }).subscribe({
    next: (res: any[]) => {       // ✅ type res as array
      let lastVoucher: string | number | null = null;

      // map to add showDate property
      this.records = res.map((row: any) => {  // ✅ type row
        const showDate = row.voucher_number !== lastVoucher;
        lastVoucher = row.voucher_number;
        return { ...row, showDate };
      });

      this.dataSource.data = this.records; // bind mapped data to table
      this.calculateTotals();              // compute totals from dataSource.data
      this.isLoading = false;
    },
    error: (err) => {
      console.error('Error loading receipt list:', err);
      this.isLoading = false;
    }
  });
}


calculateTotals() {
  const data = this.dataSource.data || [];
  this.totalDebit = data.reduce((sum, r) => sum + Number(r.debit_amount || 0), 0);
  this.totalCredit = data.reduce((sum, r) => sum + Number(r.credit_amount || 0), 0);
}

  applyFilters() {
    this.paginator.firstPage();
    this.loadReceiptData();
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
    this.applyFilters();
    //this.handleSuccess('Filters reset');
  }
   applySearch(event: any) {
    this.filters.search = event.target.value.trim();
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

  editTransaction(row: any) {
  // Navigate to receiptedit and pass the transaction ID as query param
  this.router.navigate(['/transaction/receiptedit'], {
    queryParams: { transaction_id: row.transaction_id }
  });
}
}
