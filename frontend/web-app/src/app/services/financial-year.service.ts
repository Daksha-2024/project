import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.prod';

@Injectable({
  providedIn: 'root'
})
export class FinancialYearService {
  private baseUrl = `${environment.apiUrl}/financial-years`;

  constructor(private http: HttpClient) {}

  getFinancialYears(): Observable<any[]> {
    return this.http.get<any[]>(this.baseUrl);
  }
}
