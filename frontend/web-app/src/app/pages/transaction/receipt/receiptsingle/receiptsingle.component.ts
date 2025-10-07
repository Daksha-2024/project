import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ReceiptSingleService } from '../../../../services/receipt-single.service';
import { LedgerService } from '../../../../services/ledger.service';

@Component({
  selector: 'app-receiptsingle',
  templateUrl: './receiptsingle.component.html',
  styleUrls: ['./receiptsingle.component.scss']
})
export class ReceiptsingleComponent implements OnInit {
  receiptForm!: FormGroup;
  ledgers: any[] = [];
  attachments: any[] = [];

  constructor(
    private fb: FormBuilder,
    private receiptService: ReceiptSingleService,
    private ledgerService: LedgerService
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadLedgers();
    this.loadNextVoucher();
  }

  initForm() {
    const today = new Date().toISOString().split('T')[0]; // "YYYY-MM-DD"

    this.receiptForm = this.fb.group({
      transaction_date: [today, Validators.required],
      voucher_number: [{ value: '', disabled: true }],
      dr_ledger_id: [null, Validators.required],
      cr_ledger_id: [null, Validators.required],
      transaction_amount: [0, [Validators.required, Validators.min(1)]],
      narration: ['']
    });
  }

  loadLedgers() {
    this.ledgerService.getLedgers().subscribe({
      next: (res) => (this.ledgers = res),
      error: (err) => console.error('Error loading ledgers:', err)
    });
  }

  loadNextVoucher() {
    this.receiptService.loadNextVoucher(new Date()).subscribe({
      next: (res) => {
        this.receiptForm.patchValue({ voucher_number: res.voucher_number });
        this.receiptForm.get('voucher_number')?.enable(); // allow copy
      },
      error: (err) => {
        console.error('Failed to load next voucher', err);
      }
    });
  }

  onFileSelected(event: any) {
    const files: FileList = event.target.files;
    const formData = new FormData();

    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    this.receiptService.uploadFiles(formData).subscribe({
      next: (res) => {
        this.attachments = [...this.attachments, ...res];
      },
      error: (err) => {
        console.error('File upload failed', err);
        alert('File upload failed');
      }
    });
  }

  saveReceipt() {
    if (this.receiptForm.invalid) return;

    const formValue = this.receiptForm.getRawValue();
    const payload = {
      comp_id: 1,
      financial_year_id: 2025,
      voucher_type_name: 'Receipt',
      transaction_date: formValue.transaction_date,
      narration: formValue.narration,
      created_by: 1,
      dr_lines: [
        {
          ledger_id: formValue.dr_ledger_id,
          amount: formValue.transaction_amount,
          transaction_type: 1
        }
      ],
      cr_lines: [
        {
          ledger_id: formValue.cr_ledger_id,
          amount: formValue.transaction_amount,
          transaction_type: 2
        }
      ],
      attachments: this.attachments
    };

    this.receiptService.createReceipt(payload).subscribe({
      next: (res) => {
        alert(`Receipt created successfully! ID: ${res.transaction_id}`);

        this.initForm();
        this.receiptForm.get('voucher_number')?.disable(); // lock voucher number again
        this.attachments = [];
        this.loadNextVoucher();
      },
      error: (err) => {
        console.error('Error saving receipt:', err);
        const msg = err?.error?.error || 'Failed to save receipt';
        alert(msg);
      }
    });
  }

  closeForm() {
    this.initForm(); // reset with today’s date
    this.attachments = [];
    this.loadNextVoucher(); // refresh voucher number too
  }
}
