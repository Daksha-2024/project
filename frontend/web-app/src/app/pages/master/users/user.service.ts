import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment.prod';

export interface InstUser {
  user_id: number;
  institution_id: number;
  user_name: string;
  user_alias: string;
  user_role: string;
  user_location: string;
  country_id: number;
  state_id: number;
  user_address: string;
  user_password: string;
  user_contact: string;
  user_email: string;
  user_pan: string;
  user_remarks: string;
  is_active: boolean;
  user_created_at: string;
  user_updated_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class UsersService {
  private apiUrl = `${environment.apiUrl}/users`;

  constructor(private http: HttpClient) {}

  getUsers(): Observable<InstUser[]> {
    return this.http.get<InstUser[]>(this.apiUrl);
  }
}
