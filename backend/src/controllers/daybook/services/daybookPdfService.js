// services/daybookPdfService.js
const pdf = require('html-pdf-node');
const getFilteredDaybook = require('./daybookUtils');

// Safe value formatter
const safe = (val) => (val === null || val === undefined ? '' : val);

// Format date to DD/MM/YYYY
const formatDate = (dateStr, short = false) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return short ? `${day}/${month}/${String(year).slice(-2)}` : `${day}/${month}/${year}`;
};

// Format number with comma separator
const formatNumber = (num) => (num ? Number(num).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00');

const generateDaybookPdf = async (filters) => {
  const data = await getFilteredDaybook(filters);

  // Totals
  const totalDebit = data.reduce((sum, row) => sum + (Number(row.debit_amount) || 0), 0);
  const totalCredit = data.reduce((sum, row) => sum + (Number(row.credit_amount) || 0), 0);

  // Dummy opening/closing balances
  const openingCashBalance = totalDebit * 0.1;
  const openingBankBalance = totalCredit * 0.1;
  const closingCashBalance = totalDebit - openingCashBalance;
  const closingBankBalance = totalCredit - openingBankBalance;

  // Table rows
  const tableRows = data.map(row => `
    <tr>
      <td>${safe(formatDate(row.transaction_date))}</td>
      <td>${safe(row.voucher_number)}</td>
      <td>${safe(row.voucher_type_name)}</td>
      <td>${safe(row.ledger_name)}</td>
      <td>${safe(row.transaction_narration)}</td>
        <td style="text-align: right;">
      ${row.debit_amount && Number(row.debit_amount) !== 0 ? formatNumber(row.debit_amount) : ''}
    </td>
    <td style="text-align: right;">
      ${row.credit_amount && Number(row.credit_amount) !== 0 ? formatNumber(row.credit_amount) : ''}
    </td>
    </tr>
  `).join('');

  // Totals row
  const totalsRow = `
    <tr>
      <td colspan="5" style="text-align: right; font-weight: bold;">TOTAL</td>
      <td style="text-align: right; font-weight: bold;">${formatNumber(totalDebit)}</td>
      <td style="text-align: right; font-weight: bold;">${formatNumber(totalCredit)}</td>
    </tr>
  `;

  const reportFilters = `
    <div class="report-info">
      Date From: <strong>${safe(formatDate(filters.date_from, true))}</strong>
      &nbsp;&nbsp;To: <strong>${safe(formatDate(filters.date_to, true))}</strong>
    </div>
  `;

  const html = `
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
  @page {
    margin-top: 40px;    /* space at top of each page */
    margin-bottom: 60px; /* space reserved for footer */
  }

  body {
    font-family: 'Calibri', Arial, sans-serif;
    font-size: 11px;
    margin: 30px;
    color: #000;
    padding: 20px;
  }

  h1 {
    text-align: center;
    font-size: 18px;
    margin-bottom: 5px;
  }

  .report-info {
    text-align: center;
    font-size: 12px;
    margin-bottom: 15px;
    page-break-inside: auto;
  }

  thead {
    display: table-header-group;
  }

  tfoot {
    display: table-footer-group;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th, td {
    border: 1px solid #ccc;
    padding: 6px 8px;
    font-size: 11px;
  }

  th {
    color: white;
    font-weight: bold;
    text-align: center;
    font-size: 12px;
  }

  tr:nth-child(even) {
    background-color: #d4d3d3ff;
  }

  tr {
    page-break-inside: avoid;
    page-break-after: auto;
  }

  td.num {
    text-align: right;
  }

  tfoot td {
    font-weight: bold;
    border-top: 2px solid #000;
  }

  footer {
    position: fixed;
    bottom: 20px;   /* push footer a little higher */
    width: 100%;
    text-align: center;
    font-size: 9px;
    color: #0f0f0fff;
    font-weight: bold;
  }

  .closing-balances {
    page-break-before: always;
    margin-top: 50px;   /* extra top spacing on second page */
  }
</style>

    </head>
    <body>
     <div style="page-break-inside: avoid;">
      <h1>Daybook Report</h1>
      ${reportFilters}
      <!-- Opening Balances -->
      <table style="width: 100%; border-collapse: separate; border-spacing: 0;">
      <tbody>
      <tr>
      <th style="text-align: right; font-weight: bold; color: #125c49ff;">Closing Cash Balance : ${formatNumber(openingCashBalance)}</th>
      </tr>
      <tr>
      <th style="text-align: right; font-weight: bold; color: #125c49ff;">Closing Cash Balance : ${formatNumber(openingBankBalance)}</th>
      </tr>
      </tbody>
      </table>
      <!-- Transaction Table -->
      <table>
        <thead ">
          <tr>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Date</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Voucher No</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Voucher Type</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Ledger</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Narration</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Debit</th>
            <th style="color: #131414ff;font-weight: bold;background-color: #575a5cff ">Credit</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
          ${totalsRow}
        </tbody>
          </div>
       
            
      </table>
      <!-- Closing Balances -->
      <table >
        <thead>
          <tr>
            <th style="text-align: right; font-weight: bold; color: #125c49ff;">Closing Cash Balance : ${formatNumber(closingCashBalance)}</th>
          </tr>
          <tr>
            <th style="text-align: right; font-weight: bold; color: #125c49ff;">Closing Bank Balance : ${formatNumber(closingBankBalance)}</th>
          </tr>
        </thead>
      </table>
    </body>
    </html>
  `;

//class="closing-balances"
  const file = { content: html };

 return pdf.generatePdf(file, {
  format: 'A4',
  displayHeaderFooter: true,
  margin: { top: 40, bottom: 60 },
  footerTemplate: `
    <div style="width: 100%; text-align: center; font-size: 9px; font-weight: bold; color: #0f0f0f; padding-top: 5px;">
      Page <span class="pageNumber"></span> of <span class="totalPages"></span>
    </div>
  `,
  headerTemplate: '<div></div>' // empty header
});
}
module.exports = { generateDaybookPdf };
