// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-vouchernumberlist',
//   templateUrl: './vouchernumberlist.component.html',
//   styleUrls: ['./vouchernumberlist.component.scss']
// })
// export class VouchernumberlistComponent {

// }
import { Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { FinancialYearService } from '../../../../services/financial-year.service';
import { VoucherTypeService } from '../../../../services/voucher-type.service';
import { VoucherNumberService } from '../../../../services/voucher-number.service';
import { MatDialog } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { formatDate } from '@angular/common';

@Component({
  selector: 'app-vouchernumberlist',
  templateUrl: './vouchernumberlist.component.html',
  styleUrls: ['./vouchernumberlist.component.scss']
})
export class VouchernumberlistComponent implements OnInit {

  displayedColumns: string[] = [
    'sl_no','period_type', 'prefix',  'start_number', 'suffix', 'current_number','voucher_number_preview', 'created_at', 'actions'
  ];
  dataSource = new MatTableDataSource<any>([]);
  isLoading = false;

  filters = {
    financial_year_id: 0,
    voucher_type_id: 0,
    date_from: null,
    date_to: null
  };

  financialYears: any[] = [];
  voucherTypes: any[] = [];

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private fyService: FinancialYearService,
    private vtService: VoucherTypeService,
    private voucherService: VoucherNumberService,
    private dialog: MatDialog,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.loadFinancialYears();
    this.loadVoucherTypes();
    this.loadVoucherNumbers();
  }

  loadFinancialYears() {
    this.fyService.getFinancialYears().subscribe(res => {
      this.financialYears = res;
    });
  }

  loadVoucherTypes() {
    this.vtService.getVoucherTypes().subscribe(res => {
      this.voucherTypes = res;
    });
  }

  loadVoucherNumbers() {
    this.isLoading = true;
    const params: any = {};
    if (this.filters.financial_year_id && this.filters.financial_year_id !== 0) {
      params.financial_year_id = this.filters.financial_year_id;
    }
    if (this.filters.voucher_type_id && this.filters.voucher_type_id !== 0) {
      params.voucher_type_id = this.filters.voucher_type_id;
    }
    if (this.filters.date_from) {
      params.date_from = formatDate(this.filters.date_from, 'yyyy-MM-dd', 'en');
    }
    if (this.filters.date_to) {
      params.date_to = formatDate(this.filters.date_to, 'yyyy-MM-dd', 'en');
    }

    this.voucherService.getVoucherNumbers(params.comp_id, params.financial_year_id, params.voucher_type_id)
      .subscribe(res => {
        this.dataSource.data = res.map((item: any, index: number) => ({ sl_no: index + 1, ...item }));
        this.dataSource.paginator = this.paginator;
        this.isLoading = false;
      }, err => {
        console.error(err);
        this.isLoading = false;
      });
  }

  applyFilters() {
    this.loadVoucherNumbers();
  }

//   /** Open create voucher number popup */
//   createVoucherNumber() {
//     const dialogRef = this.dialog.open(CreateVoucherNumberDialog, {
//       width: '400px',
//       data: {
//         financialYears: this.financialYears,
//         voucherTypes: this.voucherTypes
//       }
//     });

//     dialogRef.afterClosed().subscribe(result => {
//       if (result?.success) {
//         this.loadVoucherNumbers();
//       }
//     });
//   }
 }
