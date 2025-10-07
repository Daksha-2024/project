
// src/app/services/trial-balance.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TrialBalanceRow {
  row_type: 'L' | 'S' | 'G' | 'T';
  ledger_group_id: number | null;
  ledger_subgroup_id: number | null;
  id: number;
  parent_id: number | null;
  name: string;
  opening_balance: number;
  opening_balance_drcr: number;
  opening_balance_date_from: number;
  opening_balance_date_from_drcr: number;
  period_total_dr: number;
  period_total_cr: number;
  balance: number;
  balance_drcr: number;
  level?: number;           // hierarchical depth
  expandable?: boolean;     // if this row has children
  isExpanded?: boolean;     // UI toggle state
}

@Injectable({
  providedIn: 'root',
})
export class TrialBalanceService {
  private baseUrl = `${environment.apiUrl}/trialBalanceReport`;

  constructor(private http: HttpClient) {}

  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
  }

  getTrialBalance(dateFrom: string | Date, dateTo: string | Date): Observable<TrialBalanceRow[]> {
    const body = {
      date_from: this.formatDate(dateFrom),
      date_to: this.formatDate(dateTo),
    };
    return this.http.post<TrialBalanceRow[]>(this.baseUrl, body).pipe(
      map(rows => this.flattenHierarchy(rows))
    );
  }

  /** Flatten Group → Subgroup → Ledger for Angular Material Table */
  private flattenHierarchy(rows: TrialBalanceRow[]): TrialBalanceRow[] {
    const rowMap = new Map<number, TrialBalanceRow>();
    const flatRows: TrialBalanceRow[] = [];

    // Assign each row to a map by id
    rows.forEach(r => rowMap.set(r.id, { ...r, level: 0, expandable: false, isExpanded: false }));

    // Process Groups first
    rows.filter(r => r.row_type === 'G').forEach(group => {
      const g = rowMap.get(group.id)!;
      g.level = 0;
      g.expandable = true;
      flatRows.push(g);

      // Add Subgroups under this group
      rows.filter(r => r.parent_id === group.id && r.row_type === 'S').forEach(subgroup => {
        const s = rowMap.get(subgroup.id)!;
        s.level = 1;
        s.expandable = true;
        flatRows.push(s);

        // Add Ledgers under this subgroup
        rows.filter(r => r.parent_id === subgroup.id && r.row_type === 'L').forEach(ledger => {
          const l = rowMap.get(ledger.id)!;
          l.level = 2;
          l.expandable = false;
          flatRows.push(l);
        });
      });
    });

    // Add Grand Total at the end
    rows.filter(r => r.row_type === 'T').forEach(total => {
      const t = rowMap.get(total.id)!;
      t.level = 0;
      t.expandable = false;
      flatRows.push(t);
    });

    return flatRows;
  }
}
