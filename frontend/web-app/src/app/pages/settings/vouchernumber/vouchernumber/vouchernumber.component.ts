// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-vouchernumber',
//   templateUrl: './vouchernumber.component.html',
//   styleUrls: ['./vouchernumber.component.scss']
// })
// export class VouchernumberComponent {

// }

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FinancialYearService } from '../../../../services/financial-year.service';
import { VoucherTypeService } from '../../../../services/voucher-type.service';
import { VoucherNumberService } from '../../../../services/voucher-number.service';

@Component({
  selector: 'app-vouchernumber',
  templateUrl: './vouchernumber.component.html',
  styleUrls: ['./vouchernumber.component.scss']
})
export class VouchernumberComponent implements OnInit {
  voucherForm!: FormGroup;
  financialYears: any[] = [];
  voucherTypes: any[] = [];
  comp_id = 1;

  constructor(
    private fb: FormBuilder,
    private financialYearService: FinancialYearService,
    private voucherTypeService: VoucherTypeService,
    private voucherService: VoucherNumberService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadFinancialYears();
    this.loadVoucherTypes();
  }

  initForm(): void {
    this.voucherForm = this.fb.group({
      //financial_year_id: ['', Validators.required],
      financial_year_id: [''],
      voucher_type_id: ['', Validators.required],
      period_type: ['', Validators.required],
      date_from: [''],
      date_to: [''],
      prefix: [''],
      suffix: [''],
      start_number: [1, [Validators.required, Validators.min(1)]]
    });
  }

  loadFinancialYears(): void {
    this.financialYearService.getFinancialYears().subscribe({
      next: (res) => (this.financialYears = res),
      error: (err) => console.error('Error loading financial years:', err)
    });
  }

  loadVoucherTypes(): void {
    this.voucherTypeService.getVoucherTypes().subscribe({
      next: (res) => (this.voucherTypes = res),
      error: (err) => console.error('Error loading voucher types:', err)
    });
  }


  onSubmit(): void {
  if (this.voucherForm.invalid) return;

  const formValue = this.voucherForm.value;

  const payload = {
    comp_id: this.comp_id,
    financial_year_id: formValue.financial_year_id,
    voucher_type_id: formValue.voucher_type_id,
    period_type: formValue.period_type,
    date_from: formValue.date_from,
    date_to: formValue.date_to,
    prefix: formValue.prefix,
    suffix: formValue.suffix,
    start_number: formValue.start_number
  };

  this.voucherService.createVoucherNumber(payload).subscribe({
    next: (res) => {
      this.snackBar.open(`Voucher Number Config Created Successfully`, 'Close', {
        duration: 3000
      });
      this.voucherForm.reset();
    },
    error: (err) => {
      console.error('Error creating voucher config:', err);
      this.snackBar.open('Error creating voucher config', 'Close', { duration: 3000 });
    }
  });
}


  onCancel(): void {
    this.voucherForm.reset();
  }
}
