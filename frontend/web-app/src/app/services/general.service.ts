
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.prod';

@Injectable({
  providedIn: 'root'
})
export class GeneralService {
  private baseUrl = `${environment.apiUrl}/general`;

   getTransactionDateRange(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/date-range`);
  }

  constructor(private http: HttpClient) { }
  /** Utility: format date as YYYY-MM-DD for backend/Postgres */
  private formatDate(date: any): string {
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`; // e.g. 2025-09-01
  }
}
