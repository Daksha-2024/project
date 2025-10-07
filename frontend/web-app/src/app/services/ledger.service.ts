import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
@Injectable({ providedIn: 'root' })
export class LedgerService {
  private baseUrl = `${environment.apiUrl}/ledger`;

  constructor(private http: HttpClient) {}

  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`; // e.g. 2025-09-01
  }

  getFinancialYears(): Observable<any> {
    return this.http.get(`${this.baseUrl}/financial-years`);
  }

  getLedgers(): Observable<any> {
    return this.http.get(`${this.baseUrl}/list`);
  }

  getVoucherTypes(): Observable<any> {
    return this.http.get(`${this.baseUrl}/voucher-types`);
  }

  /** For report POST */
  getLedgerReport(filters: any): Observable<any> {
    const payload = {
      ...filters,
      date_from: this.formatDate(filters.date_from),
      date_to: this.formatDate(filters.date_to),
    };
    return this.http.post(`${this.baseUrl}/report`, filters);
  }

  /** For balance GET */
  getLedgerBalance(filters: any): Observable<any> {
    let params = new HttpParams();
    

    if (filters.financial_year_id) {
      params = params.set('financial_year_id', filters.financial_year_id);
    }

    if (filters.date_from) {
      params = params.set('date_from', this.formatDate(filters.date_from));
    }

    if (filters.date_to) {
      const d = new Date(filters.date_to);
      d.setHours(23, 59, 59, 999); // end of the day
      params = params.set('date_to', this.formatDate(filters.date_to));
    }

    if (filters.voucher_type_id) {
      params = params.set('voucher_type_id', filters.voucher_type_id);
    }

    if (filters.ledger_ids?.length > 0) {
      params = params.set('ledger_ids', filters.ledger_ids.join(','));
    }

    return this.http.get(`${this.baseUrl}/balance?${params.toString()}`);
  }

  
}
