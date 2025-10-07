
// import { Component, OnInit } from '@angular/core';
// import { LedgerGroupService } from '../../../../services/ledger-group.service';
// import { DaybookService } from 'src/app/services/daybook.service';

// @Component({
//   selector: 'app-group',
//   templateUrl: './group.component.html',
//   styleUrls: ['./group.component.scss']
// })
// export class GroupComponent implements OnInit {
//   financialYears: any[] = [];
//   voucherTypes: any[] = [];
//   ledgerGroups: any[] = [];
//   groupedData: any[] = [];

//   filters = {
//     financial_year_id: 0,
//     date_from: null as Date | null,
//     date_to: null as Date | null,
//     voucher_type_ids: [] as number[],
//     ledger_group_ids: [] as number[]
//   };

//   displayedColumns = [
//     'ledger_group_name',
//     'opening_balance',
//     'period_total_dr',
//     'period_total_cr',
//     'balance'
//   ];

//   pageSize = 10;
//   currentPage = 0;

//   constructor(
//     private ledgerGroupService: LedgerGroupService,
//     private daybookService: DaybookService
//   ) {}

//   ngOnInit(): void {
//     this.loadFilters();
//   }

//   /** Load dropdowns */
//   loadFilters(): void {
//     this.ledgerGroupService.getFinancialYears().subscribe(res => this.financialYears = res);
//     this.ledgerGroupService.getVoucherTypes().subscribe(res => this.voucherTypes = res);
//     this.ledgerGroupService.getLedgerGroups().subscribe(res => this.ledgerGroups = res);
//   }

//   /** Format date YYYY-MM-DD */
//   private formatDate(date: Date | string | null): string | null {
//     if (!date) return null;
//     const d = new Date(date);
//     return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
//   }

//   /** Fetch report */
//   applyFilters(): void {
//     const offset = this.currentPage * this.pageSize;

//     this.ledgerGroupService.getLedgerGroupReport(
//       {
//         ...this.filters,
//         date_from: this.formatDate(this.filters.date_from),
//         date_to: this.formatDate(this.filters.date_to),
//         voucher_type_ids: this.filters.voucher_type_ids,
//         ledger_group_ids: this.filters.ledger_group_ids
//       },
//       this.pageSize,
//       offset
//     ).subscribe(res => this.groupedData = res);
//   }

//   /** Reset filters */
//   resetFilters(): void {
//     this.filters = {
//       financial_year_id: 0,
//       date_from: null,
//       date_to: null,
//       voucher_type_ids: [],
//       ledger_group_ids: []
//     };

//     const today = new Date();
//     const currentFY = this.financialYears.find(
//       fy => new Date(fy.start_date) <= today && new Date(fy.end_date) >= today
//     );

//     if (currentFY) {
//       this.filters.financial_year_id = currentFY.financial_year_id;
//       this.filters.date_from = new Date(currentFY.start_date);
//       this.filters.date_to = new Date(currentFY.end_date);
//       this.filters.date_to.setHours(23, 59, 59, 999);
//     } else {
//       this.filters.date_from = today;
//       this.filters.date_to = today;
//     }

//     this.groupedData = [];
//     this.currentPage = 0;
//   }

//   /** Handle FY change */
//   onFinancialYearChange(financialYearId: number | null): void {
//     if (financialYearId) {
//       const fy = this.financialYears.find(f => f.financial_year_id === financialYearId);
//       if (fy) {
//         this.filters.date_from = new Date(fy.start_date);
//         this.filters.date_to = new Date(fy.end_date);
//         this.filters.date_to.setHours(23, 59, 59, 999);
//       }
//       this.applyFilters();
//     } else {
//       this.daybookService.getTransactionDateRange().subscribe(range => {
//         this.filters.date_from = range?.earliest ? new Date(range.earliest) : new Date();
//         this.filters.date_to = range?.latest ? new Date(range.latest) : new Date();
//         this.filters.date_to.setHours(23, 59, 59, 999);
//         this.applyFilters();
//       });
//     }
//   }

//   /** Pagination handler */
//   onPageChange(event: any): void {
//     this.pageSize = event.pageSize;
//     this.currentPage = event.pageIndex;
//     this.applyFilters();
//   }
// }


// src/app/pages/reports/ledger-group/ledger-group.component.ts
import { Component, OnInit } from '@angular/core';
import { LedgerGroupService } from 'src/app/services/ledger-group.service';
import { FinancialYearService } from 'src/app/services/financial-year.service';
import { VoucherTypeService } from 'src/app/services/voucher-type.service';
import { DaybookService } from 'src/app/services/daybook.service';
import { GeneralService } from 'src/app/services/general.service';

@Component({
  selector: 'app-group',
  templateUrl: './group.component.html',
  styleUrls: ['./group.component.scss']
})
export class GroupComponent implements OnInit {
  financialYears: any[] = [];
  voucherTypes: any[] = [];
  ledgerGroups: any[] = [];
  ledgerGroupReport: any[] = [];

  filters: any = {
    financial_year_id: 0,
    date_from: null,
    date_to: null,
    voucher_type_ids: [],
    ledger_group_ids: []
  };

  constructor(
    private ledgerGroupService: LedgerGroupService,
    private generalService: GeneralService,
    private daybookService: DaybookService,
    private fyService: FinancialYearService,
    private vtService: VoucherTypeService
  ) {}

  ngOnInit(): void {
    this.loadFinancialYears();
    this.loadVoucherTypes();
    this.loadLedgerGroups();
  }

  loadFinancialYears() {
    this.fyService.getFinancialYears().subscribe(res => {
      this.financialYears = res;
      this.resetFilters();
    });
  }

  loadVoucherTypes() {
    this.vtService.getVoucherTypes().subscribe(res => {
      this.voucherTypes = res;
    });
  }

  loadLedgerGroups() {
    this.ledgerGroupService.getLedgerGroups().subscribe(res => {
      this.ledgerGroups = res;
    });
  }

  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
  }

  applyFilters() {
    const filtersToSend = {
      ...this.filters,
      date_from: this.formatDate(this.filters.date_from),
      date_to: this.formatDate(this.filters.date_to),
      voucher_type_ids: this.filters.voucher_type_ids?.length ? this.filters.voucher_type_ids : null,
      ledger_group_ids: this.filters.ledger_group_ids?.length ? this.filters.ledger_group_ids : null
    };

    // Fetch detailed transactions per group
    this.ledgerGroupService.getLedgerGroupReport(filtersToSend)
      .subscribe(res => this.ledgerGroupReport = res);
  }

  resetFilters() {
    const today = new Date();
    const currentFY = this.financialYears.find(fy =>
      new Date(fy.start_date) <= today && new Date(fy.end_date) >= today
    );
    this.filters.financial_year_id = currentFY ? currentFY.financial_year_id : null;
    this.filters.date_from = today;
    this.filters.date_to = today;
    this.filters.voucher_type_ids = [];
    this.filters.ledger_group_ids = [];
    this.applyFilters();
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
