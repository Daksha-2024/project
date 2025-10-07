import { Injectable } from '@angular/core';
import { HttpClient,HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReceiptSingleService {
  private baseUrl = `${environment.apiUrl}/receipt`;

  constructor(private http: HttpClient) {}

  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`; // e.g. 2025-10-02
  }

  /** Create a new receipt */
  createReceipt(payload: any): Observable<any> {
    // format date before sending
    if (payload.transaction_date) {
      payload.transaction_date = this.formatDate(payload.transaction_date);
    }
    return this.http.post(`${this.baseUrl}/create`, payload);
  }

  /** Edit an existing receipt */
editReceipt(transactionId: number, payload: any): Observable<any> {
  if (payload.transaction_date) {
    payload.transaction_date = this.formatDate(payload.transaction_date);
  }
  return this.http.put(`${this.baseUrl}/edit/${transactionId}`, payload); // ✅ include ID
}

deleteReceipt(transaction_id: number, deleted_by: number): Observable<any> {
  return this.http.request('delete', `${this.baseUrl}/delete/${transaction_id}`, {
    body: { deleted_by }
  });
}

  /** Fetch single receipt by transaction_id */
getReceiptById(transaction_id: number): Observable<any> {
  return this.http.get(`${this.baseUrl}/single/${transaction_id}`);
}


  uploadFiles(formData: FormData): Observable<any> {
  return this.http.post(`${this.baseUrl}/upload`, formData);
}
/** Load next available voucher number */
loadNextVoucher(transaction_date: Date): Observable<any> {
  const params = { transaction_date: this.formatDate(transaction_date) };
  return this.http.get(`${this.baseUrl}/next-voucher`, { params });
}

  /** 🔹 List receipts with filters */
  getReceiptList(filters: any): Observable<any[]> {
    let params = new HttpParams()
      .set('limit', filters.limit || 25)
      .set('offset', filters.offset || 0);

    if (filters.financial_year_id && filters.financial_year_id != 0) {
      params = params.set('financial_year_id', filters.financial_year_id);
    }
    if (filters.date_from) {
      params = params.set('date_from', this.formatDate(filters.date_from));
    }
    if (filters.date_to) {
      params = params.set('date_to', this.formatDate(filters.date_to));
    }
    if (filters.search) {
      params = params.set('search', filters.search.trim());
    }

    return this.http.get<any[]>(`${this.baseUrl}/list`, { params });
  }
}
