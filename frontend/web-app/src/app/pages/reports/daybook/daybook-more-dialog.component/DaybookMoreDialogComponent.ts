import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DaybookService } from '../../../../services/daybook.service';

@Component({
  selector: 'app-daybook-more-dialog',
  templateUrl: './daybook-more-dialog.component.html',
})
export class DaybookMoreDialogComponent {
  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private daybookService: DaybookService
  ) {}

  printDaybook() {
    this.daybookService.printDaybook(this.data.filters).subscribe(res => {
      const blob = new Blob([res], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url);
    });
  }

  exportExcel() {
    this.daybookService.exportDaybookExcel(this.data.filters).subscribe(res => {
      const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Daybook.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    });
  }
}
