
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.prod';

@Injectable({
  providedIn: 'root'
})
export class DaybookService {
  private baseUrl = `${environment.apiUrl}/daybook`;

  constructor(private http: HttpClient) { }

  getDaybook(filters: any): Observable<any[]> {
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

    // pagination defaults
    params = params.set('limit', '100');
    params = params.set('offset', '0');

    return this.http.get<any[]>(this.baseUrl, { params });
  }

  getTransactionDateRange(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/date-range`);
  }

  printDaybook(filters: any) {
    return this.http.post(`${this.baseUrl}/print`, filters, { responseType: 'blob' });
  }

  exportDaybookExcel(filters: any) {
    return this.http.post(`${this.baseUrl}/excel`, filters, { responseType: 'blob' });
  }


  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`; // e.g. 2025-09-01
  }
}
