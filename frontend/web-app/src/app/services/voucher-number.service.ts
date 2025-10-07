import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class VoucherNumberService {
  private baseUrl = `${environment.apiUrl}/voucher-number`; // Adjust base if needed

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

  /** Get list of voucher sequences / numbers */
  getVoucherNumbers(
    comp_id?: number,
    financial_year_id?: number,
    voucher_type_id?: number
  ): Observable<any> {
    let params = new HttpParams();
    if (comp_id) params = params.set('comp_id', comp_id);
    if (financial_year_id) params = params.set('financial_year_id', financial_year_id);
    if (voucher_type_id) params = params.set('voucher_type_id', voucher_type_id);

    return this.http.get(`${this.baseUrl}/list`, { params });
  }

  /** Create or fetch next voucher number */
  // createVoucherNumber(payload: {
  //   comp_id: number;
  //   financial_year_id: number;
  //   voucher_type_id: number;
  //   transaction_date: string | Date;
  //   user_id?: number;
  // }): Observable<any> {
  //   const body = {
  //     ...payload,
  //     transaction_date: this.formatDate(payload.transaction_date)
  //   };
  //   return this.http.post(`${this.baseUrl}/create`, body);
  // }
   /** Create voucher number configuration */
  createVoucherNumber(payload: any): Observable<any> {
    const body = {
      ...payload,
      date_from: this.formatDate(payload.date_from),
      date_to: this.formatDate(payload.date_to)
    };
    return this.http.post(`${this.baseUrl}/create`, body);
  }
}
