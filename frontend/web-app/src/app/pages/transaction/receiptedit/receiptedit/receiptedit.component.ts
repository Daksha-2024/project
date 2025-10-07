// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-receiptedit',
//   templateUrl: './receiptedit.component.html',
//   styleUrls: ['./receiptedit.component.scss']
// })
// export class ReceipteditComponent {

// }

import { Component, OnInit, Input } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ReceiptSingleService } from '../../../../services/receipt-single.service';
import { LedgerService } from '../../../../services/ledger.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-receiptedit',
  templateUrl: './receiptedit.component.html',
  styleUrls: ['./receiptedit.component.scss']
})
export class ReceipteditComponent implements OnInit {
  @Input() transactionToEdit: any; // Pass transaction object to edit
  receiptForm!: FormGroup;
  ledgers: any[] = [];
  attachments: any[] = [];

  constructor(
    private fb: FormBuilder,
    private receiptService: ReceiptSingleService,
    private ledgerService: LedgerService,
    private route: ActivatedRoute,
    private router: Router
  ) { }


  ngOnInit(): void {
    this.initForm();
    this.loadLedgers();

    this.route.queryParams.subscribe(params => {
      const txId = params['transaction_id'];
      if (txId) {
        this.loadTransactionById(txId);
      }
    });
  }


  loadTransactionById(transaction_id: number) {
    this.receiptService.getReceiptById(transaction_id).subscribe({
      next: (tx) => {
        this.transactionToEdit = tx; // ✅ assign to class property
        this.loadTransaction(tx);
      },
      error: (err) => console.error('Failed to load transaction', err)
    });
  }

  initForm() {
    this.receiptForm = this.fb.group({
      transaction_date: ['', Validators.required],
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

  loadTransaction(tx: any) {
    this.receiptForm.patchValue({
      transaction_date: tx.transaction_date,
      voucher_number: tx.voucher_number,
      dr_ledger_id: tx.dr_lines[0]?.ledger_id || null,
      cr_ledger_id: tx.cr_lines[0]?.ledger_id || null,
      transaction_amount: tx.dr_lines[0]?.amount || 0,
      narration: tx.narration || ''
    });

    this.attachments = tx.attachments || [];
  }
  removeAttachment(index: number) {
    this.attachments.splice(index, 1); // removes attachment at index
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


  updateReceipt() {
    if (this.receiptForm.invalid || !this.transactionToEdit) return;

    const formValue = this.receiptForm.getRawValue();
    const payload = {
      transaction_id: this.transactionToEdit.transaction_id,
      transaction_date: formValue.transaction_date,
      narration: formValue.narration,
      updated_by: 1, // logged-in user
      dr_lines: [
        { ledger_id: formValue.dr_ledger_id, amount: formValue.transaction_amount }
      ],
      cr_lines: [
        { ledger_id: formValue.cr_ledger_id, amount: formValue.transaction_amount }
      ],
      attachments: this.attachments
    };

    this.receiptService.editReceipt(this.transactionToEdit.transaction_id, payload).subscribe({
      next: (res) => {
        alert(`Receipt updated successfully! ID: ${res.transaction_id}`);
        this.router.navigate(['/transaction/receiptlist']); // 🔹 redirect back to list
      },
      error: (err) => {
        console.error('Error updating receipt:', err);
        alert(err?.error?.error || 'Failed to update receipt');
      }
    });
  }
  cancelEdit() {
    this.receiptForm.reset();
    this.attachments = [];
     this.router.navigate(['/transaction/receiptlist']); // 🔹 redirect back to list
  }

//   deleteReceipt() {
//   if (!this.transactionToEdit) return;

//   const confirmed = confirm(
//     `Are you sure you want to delete receipt ${this.transactionToEdit.voucher_number}?`
//   );
//   if (!confirmed) return;

//   this.receiptService.deleteReceipt(
//     Number(this.transactionToEdit.transaction_id),
//     1 // logged-in user ID as number
//   ).subscribe({
//     next: (res) => {
//       alert(`Receipt deleted successfully!`);
//       this.router.navigate(['/transaction/receiptlist']); // redirect back to list
//     },
//     error: (err) => {
//       console.error('Error deleting receipt:', err);
//       alert(err?.error?.error || 'Failed to delete receipt');
//     }
//   });
// }
deleteReceipt() {
  if (!this.transactionToEdit) return;

  const confirmed = confirm(
    `Are you sure you want to delete receipt ${this.transactionToEdit.voucher_number}?`
  );
  if (!confirmed) return;

  this.receiptService
    .deleteReceipt(this.transactionToEdit.transaction_id, 1) // pass userId as number, not string
    .subscribe({
      next: () => {
        alert(`Receipt deleted successfully!`);
        this.router.navigate(['/transaction/receiptlist']);
      },
      error: (err) => {
        console.error('Error deleting receipt:', err);
        alert(err?.error?.error || 'Failed to delete receipt');
      }
    });
}


}
