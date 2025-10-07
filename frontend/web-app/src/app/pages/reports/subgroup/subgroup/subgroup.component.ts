// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-subgroup',
//   templateUrl: './subgroup.component.html',
//   styleUrls: ['./subgroup.component.scss']
// })
// export class SubgroupComponent {

// }

import { Component, OnInit } from '@angular/core';
import { LedgerSubgroupService } from 'src/app/services/ledger-subgroup.service';
import { FinancialYearService } from 'src/app/services/financial-year.service';
import { VoucherTypeService} from 'src/app/services/voucher-type.service';
import { DaybookService } from 'src/app/services/daybook.service';
import { GeneralService } from 'src/app/services/general.service';


@Component({
  selector: 'app-subgroup',
  templateUrl: './subgroup.component.html',
  styleUrls: ['./subgroup.component.scss']
})
export class SubgroupComponent implements OnInit {
  financialYears: any[] = [];
  voucherTypes: any[] = [];
  ledgerSubgroups: any[] = [];
  ledgerSubgroupBalance: any[] = [];
  ledgerSubgroupReport: any[] = [];

  filters: any = {
    financial_year_id: 0,
    date_from: null,
    date_to: null,
    voucher_type_ids: [],
    ledger_subgroup_ids: []
  };

  constructor(
    private ledgerSubgroupService: LedgerSubgroupService,
    private generalService: GeneralService,
    private daybookService: DaybookService,
    private fyService: FinancialYearService,
    private vtService: VoucherTypeService
  ) {}

  ngOnInit(): void {
    this.loadFinancialYears();
    this.loadVoucherTypes();
    this.loadLedgerSubgroups();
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

  loadLedgerSubgroups() {
    this.ledgerSubgroupService.getLedgerSubgroups().subscribe(res => {
      this.ledgerSubgroups = res;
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
      ledger_subgroup_ids: this.filters.ledger_subgroup_ids?.length ? this.filters.ledger_subgroup_ids : null
    };


    // Fetch detailed transactions per subgroup
    this.ledgerSubgroupService.getLedgerSubgroupReport(filtersToSend)
      .subscribe(res => this.ledgerSubgroupReport = res);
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
    this.filters.ledger_subgroup_ids = [];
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
