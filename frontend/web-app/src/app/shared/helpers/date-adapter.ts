// import { Injectable } from '@angular/core';
// import { NativeDateAdapter } from '@angular/material/core';

// @Injectable()
// export class AppDateAdapter extends NativeDateAdapter {
//   override format(date: Date, displayFormat: Object): string {
//     if (displayFormat === 'input') {
//       let day = date.getDate().toString().padStart(2, '0');
//       let monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
//                         'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
//       let month = monthNames[date.getMonth()];
//       let year = date.getFullYear();
//       return `${day}-${month}-${year}`;
//     }
//     return date.toDateString();
//   }
// }
// export const MY_DATE_FORMATS = {
//   parse: {
//     dateInput: 'YYYY-MM-DD', // parsing from user input
//   },
//   display: {
//     dateInput: 'input', // how it shows inside input
//     monthYearLabel: 'MMM YYYY',
//     dateA11yLabel: 'LL',
//     monthYearA11yLabel: 'MMMM YYYY',
//   },
// };

import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

@Injectable()
export class AppDateAdapter extends NativeDateAdapter {
  override format(date: Date, displayFormat: Object): string {
    if (displayFormat === 'input') {
      const day = date.getDate().toString().padStart(2, '0');   // 01
      const month = (date.getMonth() + 1).toString().padStart(2, '0'); // 09
      const year = date.getFullYear(); // 2025
      return `${day}/${month}/${year}`; // 01/09/2025
    }
    return super.format(date, displayFormat);
  }
}
