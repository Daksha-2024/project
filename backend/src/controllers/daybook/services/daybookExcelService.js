// // services/daybookExcelService.js
// const excel = require('node-excel-export');
// const getFilteredDaybook = require('./daybookUtils');

// const generateDaybookExcel = async (filters) => {
//   const data = await getFilteredDaybook(filters);

//   // Define styles
//   const styles = {
//     headerDark: {
//       fill: { fgColor: { rgb: 'FF000000' } },
//       font: { color: { rgb: 'FFFFFFFF' }, bold: true, sz: 12 },
//       alignment: { horizontal: 'center' }
//     },
//     cell: {
//       font: { sz: 10 },
//       alignment: { horizontal: 'left' }
//     }
//   };

//   // Define specification
//   const specification = {
//     transaction_date: { displayName: 'Date', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 100 },
//     voucher_number: { displayName: 'Voucher No', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 100 },
//     ledger_name: { displayName: 'Ledger', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 150 },
//     transaction_type: { displayName: 'Type', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 60 },
//     debit_amount: { displayName: 'Debit', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 80 },
//     credit_amount: { displayName: 'Credit', headerStyle: styles.headerDark, cellStyle: styles.cell, width: 80 }
//   };

//   // Dataset
//   const dataset = data.map(row => ({
//     transaction_date: row.transaction_date?.toISOString().split('T')[0] || '',
//     voucher_number: row.voucher_number || '',
//     ledger_name: row.ledger_name || '',
//     transaction_type: row.transaction_type || '',
//     debit_amount: row.debit_amount || '',
//     credit_amount: row.credit_amount || ''
//   }));

//   // Create report
//   const report = excel.buildExport([
//     {
//       name: 'Daybook',
//       specification,
//       data: dataset
//     }
//   ]);

//   return report; // buffer
// };

// module.exports = { generateDaybookExcel };
// services/daybookExcelService.js
const excel = require('node-excel-export');
const getFilteredDaybook = require('./daybookUtils');

const generateDaybookExcel = async (filters) => {
  const data = await getFilteredDaybook(filters);

  // ✅ Styles
  const styles = {
    header: {
      fill: { fgColor: { rgb: 'FF125C49' } }, // Dark green header
      font: { color: { rgb: 'FFFFFFFF' }, bold: true, sz: 11 },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: {
        top: { style: 'thin', color: { rgb: 'FF000000' } },
        left: { style: 'thin', color: { rgb: 'FF000000' } },
        right: { style: 'thin', color: { rgb: 'FF000000' } },
        bottom: { style: 'thin', color: { rgb: 'FF000000' } }
      }
    },
    cell: {
      font: { sz: 10, color: { rgb: 'FF000000' } },
      alignment: { horizontal: 'left' },
      border: {
        top: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        left: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        right: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        bottom: { style: 'thin', color: { rgb: 'FFCCCCCC' } }
      }
    },
    numberCell: {
      font: { sz: 10 },
      alignment: { horizontal: 'right' },
      numFmt: '#,##0.00;(#,##0.00);""', // Blank if zero
      border: {
        top: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        left: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        right: { style: 'thin', color: { rgb: 'FFCCCCCC' } },
        bottom: { style: 'thin', color: { rgb: 'FFCCCCCC' } }
      }
    },
    reportTitle: {
      font: { sz: 14, bold: true, color: { rgb: 'FF125C49' } },
      alignment: { horizontal: 'center' }
    },
    subTitle: {
      font: { sz: 11, color: { rgb: 'FF444444' } },
      alignment: { horizontal: 'center' }
    },
    total: {
      font: { sz: 11, bold: true },
      alignment: { horizontal: 'right' },
      fill: { fgColor: { rgb: 'FFF2F2F2' } }
    }
  };

  // ✅ Specification
  const specification = {
    transaction_date: {
      displayName: 'Date',
      headerStyle: styles.header,
      cellStyle: styles.cell,
      width: 90
    },
    voucher_number: {
      displayName: 'Voucher No',
      headerStyle: styles.header,
      cellStyle: styles.cell,
      width: 100
    },
    voucher_type_name: {
      displayName: 'Voucher Type',
      headerStyle: styles.header,
      cellStyle: styles.cell,
      width: 120
    },
    ledger_name: {
      displayName: 'Ledger',
      headerStyle: styles.header,
      cellStyle: styles.cell,
      width: 160
    },
    transaction_narration: {
      displayName: 'Narration',
      headerStyle: styles.header,
      cellStyle: styles.cell,
      width: 220
    },
    debit_amount: {
      displayName: 'Debit',
      headerStyle: styles.header,
      cellStyle: styles.numberCell,
      width: 100
    },
    credit_amount: {
      displayName: 'Credit',
      headerStyle: styles.header,
      cellStyle: styles.numberCell,
      width: 100
    }
  };

  // ✅ Dataset
  const dataset = data.map(row => ({
    transaction_date: row.transaction_date?.toISOString().split('T')[0] || '',
    voucher_number: row.voucher_number || '',
    voucher_type_name: row.voucher_type_name || '',
    ledger_name: row.ledger_name || '',
    transaction_narration: row.transaction_narration || '',
    debit_amount: row.debit_amount && Number(row.debit_amount) !== 0 ? Number(row.debit_amount) : '',
    credit_amount: row.credit_amount && Number(row.credit_amount) !== 0 ? Number(row.credit_amount) : ''
  }));

  // ✅ Totals
  const totalDebit = data.reduce((sum, r) => sum + (Number(r.debit_amount) || 0), 0);
  const totalCredit = data.reduce((sum, r) => sum + (Number(r.credit_amount) || 0), 0);

  dataset.push({
    transaction_date: '',
    voucher_number: '',
    voucher_type_name: '',
    ledger_name: '',
    transaction_narration: 'TOTAL',
    debit_amount: totalDebit,
    credit_amount: totalCredit
  });

  // ✅ Report Title + Metadata
  const report = excel.buildExport([
    {
      name: 'Daybook',
      heading: [
        [{ value: 'Daybook Report', style: styles.reportTitle }],
        [
          {
            value: `Date From: ${filters.date_from || ''}  To: ${filters.date_to || ''}`,
            style: styles.subTitle
          }
        ],
        [] // Empty row for spacing
      ],
      specification,
      data: dataset,
      merges: [
        { start: { row: 1, column: 1 }, end: { row: 1, column: 7 } }, // Title merge
        { start: { row: 2, column: 1 }, end: { row: 2, column: 7 } }  // Subtitle merge
      ]
    }
  ]);

  return report;
};

module.exports = { generateDaybookExcel };
