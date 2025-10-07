
import { Component, OnInit } from '@angular/core';
import { TrialBalanceService, TrialBalanceRow } from 'src/app/services/trial-balance.service';
import { FinancialYearService } from 'src/app/services/financial-year.service';
import { MatTableDataSource } from '@angular/material/table';

@Component({
  selector: 'app-trialbalance',
  templateUrl: './trialbalance.component.html',
  styleUrls: ['./trialbalance.component.scss']
})
export class TrialbalanceComponent implements OnInit {
  displayedColumns: string[] = [
    'name',
    'opening_balance',
    'opening_balance_drcr',
    'opening_balance_date_from',
    'opening_balance_date_from_drcr',
    'period_total_dr',
    'period_total_cr',
    'balance',
    'balance_drcr'
  ];

  dataSource = new MatTableDataSource<TrialBalanceRow>([]);
  allRows: TrialBalanceRow[] = [];

  financialYears: any[] = [];
  filters: any = {
    financial_year_id: 0,
    date_from: null,
    date_to: null
  };

  constructor(
    private trialBalanceService: TrialBalanceService,
    private fyService: FinancialYearService
  ) {}

  ngOnInit(): void {
    this.fyService.getFinancialYears().subscribe(fys => {
      this.financialYears = fys;
      this.resetFilters();
    });
  }

  /** Load trial balance from service */
  loadTrialBalance() {
    const { date_from, date_to } = this.filters;
    if (!date_from || !date_to) return;

    this.trialBalanceService.getTrialBalance(date_from, date_to).subscribe(rows => {
      this.allRows = this.addLevels(rows);
      this.dataSource.data = this.getVisibleRows();
    });
  }

  /** Add hierarchy levels for indentation */
  private addLevels(rows: TrialBalanceRow[]): TrialBalanceRow[] {
    return rows.map(row => {
      let level = 0;
      if (row.row_type === 'G') level = 0;
      else if (row.row_type === 'S') level = 1;
      else if (row.row_type === 'L') level = 2;
      else if (row.row_type === 'T') level = 0;
      return { ...row, level, isExpanded: false, expandable: row.row_type !== 'L' && row.row_type !== 'T' };
    });
  }

  /** Toggle expand/collapse */
  toggleRow(row: TrialBalanceRow) {
    row.isExpanded = !row.isExpanded;
    this.dataSource.data = this.getVisibleRows();
  }

  /** Return only visible rows */
  private getVisibleRows(): TrialBalanceRow[] {
    const visible: TrialBalanceRow[] = [];
    const expandedMap = new Map<number, boolean>();

    for (const row of this.allRows) {
      if (!row.parent_id || expandedMap.get(row.parent_id)) {
        visible.push(row);
        expandedMap.set(row.id, row.isExpanded || false);
      }
    }
    return visible;
  }

  /** Indentation padding */
  getPadding(row: TrialBalanceRow): string {
    return `${row.level! * 20}px`;
  }

  /** Format numbers */
  formatNumber(value: number): string {
    return value?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00';
  }

  /** Apply filters */
  applyFilters() {
    this.loadTrialBalance();
  }

  /** Reset filters to current financial year or today */
  resetFilters() {
    const today = new Date();
    const currentFY = this.financialYears.find(fy =>
      new Date(fy.start_date) <= today && new Date(fy.end_date) >= today
    );
    this.filters.financial_year_id = currentFY ? currentFY.financial_year_id : 0;
    if (currentFY) {
      this.filters.date_from = new Date(currentFY.start_date);
      this.filters.date_to = new Date(currentFY.end_date);
      this.filters.date_to.setHours(23, 59, 59, 999);
    } else {
      this.filters.date_from = today;
      this.filters.date_to = today;
    }
    this.loadTrialBalance();
  }

  /** Handle financial year selection change */
  onFinancialYearChange(financialYearId: number | null) {
    if (financialYearId && financialYearId !== 0) {
      const selectedFY = this.financialYears.find(fy => fy.financial_year_id === financialYearId);
      if (selectedFY) {
        this.filters.date_from = new Date(selectedFY.start_date);
        this.filters.date_to = new Date(selectedFY.end_date);
        this.filters.date_to.setHours(23, 59, 59, 999);
      }
    } else {
      // "All" selected → fallback to today
      const today = new Date();
      this.filters.date_from = today;
      this.filters.date_to = today;
      this.filters.date_to.setHours(23, 59, 59, 999);
    }
    this.applyFilters();
  }
}
