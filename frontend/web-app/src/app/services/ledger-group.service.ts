// src/app/services/ledger-group.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class LedgerGroupService {
  private baseUrl = `${environment.apiUrl}/ledgerGroupReport`;

  constructor(private http: HttpClient) {}

  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
  }

  /** Fetch financial years */
  getFinancialYears(): Observable<any> {
    return this.http.get(`${this.baseUrl}/financial-years`);
  }

  /** Fetch all ledger groups */
  getLedgerGroups(): Observable<any> {
    return this.http.get(`${this.baseUrl}/list`);
  }

  /** Fetch voucher types */
  getVoucherTypes(): Observable<any> {
    return this.http.get(`${this.baseUrl}/voucher-types`);
  }

  /** Ledger Group Report POST */
  getLedgerGroupReport(filters: any): Observable<any> {
    const payload = {
      ...filters,
      date_from: this.formatDate(filters.date_from),
      date_to: this.formatDate(filters.date_to),
    };
    return this.http.post(`${this.baseUrl}/report`, payload);
  }
}
