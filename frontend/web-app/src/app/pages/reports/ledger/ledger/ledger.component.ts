// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-ledger',
//   templateUrl: './ledger.component.html',
//   styleUrls: ['./ledger.component.scss']
// })
// export class LedgerComponent {

//   }

import { Component, OnInit } from '@angular/core';
import { LedgerService } from '../../../../services/ledger.service';
import { DaybookService } from 'src/app/services/daybook.service';
import { GeneralService } from 'src/app/services/general.service';
@Component({
  selector: 'app-ledger',
  templateUrl: './ledger.component.html',
  styleUrls: ['./ledger.component.scss']
})
export class LedgerComponent implements OnInit {
  financialYears: any[] = [];
  voucherTypes: any[] = [];
  ledgers: any[] = [];
  data: any[] = [];

  filters: any = {
    financial_year_id: 0,
    date_from: null,
    date_to: null,
    voucher_type_ids: [],
    ledger_ids: []
  };

    ledgerBalance: any[] = [];
  ledgerReport: any[] = []; 

  constructor(
    private ledgerService: LedgerService,
    private generalService: GeneralService,
    private daybookService:DaybookService) {}

  ngOnInit(): void {
    this.loadFinancialYears();
    this.loadVoucherTypes();
    this.loadLedgers();
  }

  loadFinancialYears() {
    this.ledgerService.getFinancialYears().subscribe(res => {
      this.financialYears = res;
    });
  }

  loadVoucherTypes() {
    this.ledgerService.getVoucherTypes().subscribe(res => {
      this.voucherTypes = res;
    });
  }

  loadLedgers() {
    this.ledgerService.getLedgers().subscribe(res => {
      this.ledgers = res;
    });
  }
  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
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
    voucher_type_ids: this.filters.voucher_type_ids.length ? this.filters.voucher_type_ids : null,
    ledger_ids: this.filters.ledger_ids.length ? this.filters.ledger_ids : null
  };

  // Fetch summary per ledger
  this.ledgerService.getLedgerBalance(filtersToSend).subscribe(
    res => this.ledgerBalance = res
  );

  // Fetch detailed transactions per ledger
  this.ledgerService.getLedgerReport(filtersToSend).subscribe(
    res => this.ledgerReport = res
  );
  this.loadLedgers();
}

   resetFilters() {
    const today = new Date();
    const currentFY = this.financialYears.find(fy =>
    new Date(fy.start_date) <= today && new Date(fy.end_date) >= today);
    this.filters.financial_year_id = currentFY ? currentFY.financial_year_id : null;
    this.filters.date_from = today;
    this.filters.date_to = today;
    this.filters.voucher_type_ids = null;
    this.filters.ledger_ids = null;
    this.loadLedgers();
  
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
  // get groupedData() {
  //   if (!this.data.length) return [];
  //   if (this.filters.ledger_ids.length <= 1) {
  //     return this.data; // single ledger → show as-is
  //   } else {
  //     // multiple ledgers → group by ledger_id
  //     const grouped: { [key: string]: any } = {};
  //     for (const row of this.data) {
  //       if (!grouped[row.ledger_id]) {
  //         grouped[row.ledger_id] = {
  //           ledger_id: row.ledger_id,
  //           ledger_name: row.ledger_name,
  //           opening_balance: 0,
  //           period_total_dr: 0,
  //           period_total_cr: 0,
  //           ledger_balance: 0
  //         };
  //       }
  //       grouped[row.ledger_id].opening_balance += row.opening_balance;
  //       grouped[row.ledger_id].period_total_dr += row.period_total_dr;
  //       grouped[row.ledger_id].period_total_cr += row.period_total_cr;
  //       grouped[row.ledger_id].ledger_balance += row.ledger_balance;
  //     }
  //     return Object.values(grouped);
  //   }
  // }
  get groupedData() {
     const data = this.ledgerBalance || []; // default to empty array
  if (!data.length) return [];
  if (!this.ledgerBalance.length) return [];
  
  if (this.filters.ledger_ids.length <= 1) {
    return this.ledgerBalance; // single ledger → show as-is
  } else {
    // multiple ledgers → group by ledger_id
    const grouped: { [key: string]: any } = {};
    for (const row of this.ledgerBalance) {
      if (!grouped[row.ledger_id]) {
        grouped[row.ledger_id] = {
          ledger_id: row.ledger_id,
          ledger_name: row.ledger_name,
          opening_balance: 0,
          period_total_dr: 0,
          period_total_cr: 0,
          ledger_balance: 0
        };
      }
      grouped[row.ledger_id].opening_balance += row.opening_balance;
      grouped[row.ledger_id].period_total_dr += row.period_total_dr;
      grouped[row.ledger_id].period_total_cr += row.period_total_cr;
      grouped[row.ledger_id].ledger_balance += row.ledger_balance;
    }
    return Object.values(grouped);
  }
}

}
