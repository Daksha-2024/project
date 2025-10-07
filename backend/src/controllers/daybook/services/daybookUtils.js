// // services/daybookUtils.js
// const pool = require('../../../config/db');

// const getFilteredDaybook = async (filters) => {
//   const { financial_year_id, date_from, date_to, voucher_type_id } = filters;
//   const result = await pool.query(
//     `SELECT 
//       t.transaction_id, t.voucher_number, t.transaction_date, t.narration AS transaction_narration,
//       l.ledger_name, tl.transaction_type, 
//       CASE WHEN tl.transaction_type='DR' THEN tl.transaction_amount ELSE null END AS debit_amount,
//       CASE WHEN tl.transaction_type='CR' THEN tl.transaction_amount ELSE null END AS credit_amount
//     FROM transaction t
//     JOIN transaction_line tl ON t.transaction_id = tl.transaction_id
//     JOIN ledger l ON l.ledger_id = tl.ledger_id
//     WHERE ($1::int IS NULL OR t.financial_year_id = $1)
//       AND ($2::date IS NULL OR t.transaction_date >= $2)
//       AND ($3::date IS NULL OR t.transaction_date <= $3)
//       AND ($4::int IS NULL OR t.voucher_type_id = $4)
//     ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id`,
//     [financial_year_id || null, date_from || null, date_to || null, voucher_type_id || null]
//   );
//   return result.rows;
// };

// module.exports = getFilteredDaybook;

// const pool = require('../../../config/db');

// const getFilteredDaybook = async (filters) => {
//   const { financial_year_id, date_from, date_to, voucher_type_id } = filters;
//   const result = await pool.query(
//     `SELECT 
//         t.transaction_id, 
//         t.voucher_number, 
//         t.transaction_date, 
//         t.narration AS transaction_narration,
//         vt.voucher_type_name, 
//         l.ledger_name, 
//         tl.transaction_line_id, 
//         tl.transaction_type,
//         CASE WHEN tl.transaction_type = 'DR' THEN tl.transaction_amount ELSE null END AS debit_amount,
//         CASE WHEN tl.transaction_type = 'CR' THEN tl.transaction_amount ELSE null END AS credit_amount,
//         COALESCE(tl.attachment, t.transaction_attachment) AS attachment
//      FROM public.transaction t
//      JOIN public.transaction_line tl 
//        ON t.transaction_id = tl.transaction_id
//      JOIN public.ledger l 
//        ON l.ledger_id = tl.ledger_id
//      JOIN public.voucher_types vt
//        ON vt.voucher_type_id = t.voucher_type_id
//      WHERE ($1::int IS NULL OR t.financial_year_id = $1)
//         AND ($2::date IS NULL OR t.transaction_date >= $2::date)
//       AND ($3::date IS NULL OR t.transaction_date <= $3::date + INTERVAL '1 day')
//        AND ($4::int IS NULL OR t.voucher_type_id = $4)
//      ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id`,
//     [financial_year_id || null, date_from || null, date_to || null, voucher_type_id || null]
//   );

//   return result.rows;
// };

// module.exports = getFilteredDaybook;
const pool = require('../../../config/db');

const getFilteredDaybook = async (filters) => {
  const { financial_year_id, date_from, date_to, voucher_type_id } = filters;

  const result = await pool.query(
    `SELECT 
        t.transaction_id, 
        t.voucher_number, 
        t.transaction_date, 
        t.narration AS transaction_narration,
        vt.voucher_type_name, 
        l.ledger_name, 
        tl.transaction_line_id, 
        tl.transaction_type,
        CASE WHEN tl.transaction_type = 1 THEN tl.transaction_amount ELSE null END AS debit_amount,
        CASE WHEN tl.transaction_type = 2 THEN tl.transaction_amount ELSE null END AS credit_amount,
        COALESCE(tl.attachment, t.transaction_attachment) AS attachment
     FROM public.transaction t
     JOIN public.transaction_line tl 
       ON t.transaction_id = tl.transaction_id
     JOIN public.ledger l 
       ON l.ledger_id = tl.ledger_id
     JOIN public.voucher_types vt
       ON vt.voucher_type_id = t.voucher_type_id
     WHERE ($1::int IS NULL OR t.financial_year_id = $1)
       AND ($2::date IS NULL OR t.transaction_date >= $2::date)
       AND ($3::date IS NULL OR t.transaction_date < ($3::date + INTERVAL '1 day'))
       AND ($4::int IS NULL OR t.voucher_type_id = $4)
     ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id`,
    [financial_year_id || null, date_from || null, date_to || null, voucher_type_id || null]
  );

  return result.rows;
};

module.exports = getFilteredDaybook;
