const pool = require('../../config/db');

const getLedgerReport = async (req, res) => {
  try {
    const {
      financial_year_id,
      date_from,
      date_to,
      voucher_type_ids,
      ledger_ids
    } = req.body;

    const voucherIds = voucher_type_ids?.length ? voucher_type_ids : null;
    const ledgerIds = ledger_ids?.length ? ledger_ids : null;

    if (!ledgerIds) return res.json([]);

    const result = await pool.query(`
      WITH params AS (
        SELECT 
            $1::int AS financial_year_id,
            $2::date AS date_from,
            $3::date AS date_to,
            $4::int[] AS voucher_type_ids,
            $5::int[] AS ledger_ids
      ),
      transactions_combined AS (
          SELECT
              tl.ledger_id,
              t.transaction_id,
              t.transaction_date,
              t.voucher_number,
              vt.voucher_type_name,
              t.narration AS transaction_narration,
              l.ledger_name,
              tl.transaction_type,
              tl.transaction_amount,
              COALESCE(tl.attachment, t.transaction_attachment) AS attachment
          FROM public.transaction_line tl
          JOIN public.transaction t ON t.transaction_id = tl.transaction_id
          JOIN public.ledger l ON l.ledger_id = tl.ledger_id
          JOIN public.voucher_types vt ON vt.voucher_type_id = t.voucher_type_id
          JOIN params p ON TRUE
          WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
            AND (p.voucher_type_ids IS NULL OR array_length(p.voucher_type_ids,1) = 0 OR t.voucher_type_id = ANY(p.voucher_type_ids))
            AND (p.ledger_ids IS NOT NULL AND tl.ledger_id = ANY(p.ledger_ids))
      )
      SELECT
          tc.ledger_id,
          tc.transaction_date,
          tc.voucher_number,
          tc.voucher_type_name,
          tc.transaction_narration,
          tc.ledger_name,
          CASE WHEN tc.transaction_type = 1 THEN tc.transaction_amount ELSE NULL END AS debit_amount,
          CASE WHEN tc.transaction_type = 2 THEN tc.transaction_amount ELSE NULL END AS credit_amount,
          tc.attachment,
          SUM(
            CASE WHEN tc.transaction_type = 1 THEN tc.transaction_amount ELSE 0 END -
            CASE WHEN tc.transaction_type = 2 THEN tc.transaction_amount ELSE 0 END
          ) OVER (
            PARTITION BY tc.ledger_id
            ORDER BY tc.transaction_date, tc.voucher_number
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          ) AS running_balance
      FROM transactions_combined tc
      ORDER BY tc.ledger_id, tc.transaction_date, tc.voucher_number;
    `, 
    [financial_year_id, date_from, date_to, voucherIds, ledgerIds]);

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger report:', err);
    res.status(500).json({ error: err.message });
  }
};


const getLedgerBalance = async (req, res) => {
  try {
    const {
      financial_year_id,
      date_from,
      date_to,
      voucher_type_ids,
      ledger_ids,
      limit = 10,
      offset = 0
    } = req.query;

    const parseArrayParam = (param) => {
      if (!param) return null;
      if (Array.isArray(param)) return param.map(Number);
      if (typeof param === "string") return param.split(",").map(Number);
      return null;
    };

    const cleanIds = (arr) => {
      if (!arr) return null;
      const filtered = arr.filter(id => id !== 0);
      return filtered.length ? filtered : null;
    };

    const voucherTypeIds = cleanIds(parseArrayParam(voucher_type_ids));
    const ledgerIds = cleanIds(parseArrayParam(ledger_ids));

    const query = `
    WITH params AS (
    SELECT 
        $2::date AS date_from,
        $3::date AS date_to
),
ledger_opening AS (
    SELECT
        l.ledger_id,
         l.ledger_name, -- ✅ bring the name here
        CASE 
            WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
            WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
            ELSE 0
        END AS opening_balance
    FROM public.ledger l
    WHERE ($5::int[] IS NULL OR l.ledger_id = ANY($5))
),
transactions_before AS (
    SELECT
        tl.ledger_id,
        SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
        SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
    FROM public.transaction_line tl
    JOIN public.transaction t ON t.transaction_id = tl.transaction_id
    CROSS JOIN params p
    WHERE ($1::int IS NULL OR t.financial_year_id = $1)
      AND ($4::int[] IS NULL OR t.voucher_type_id = ANY($4))
      AND ($5::int[] IS NULL OR tl.ledger_id = ANY($5))
      AND t.transaction_date < p.date_from
    GROUP BY tl.ledger_id
),
transactions_in_period AS (
    SELECT
        tl.ledger_id,
        SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
        SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
    FROM public.transaction_line tl
    JOIN public.transaction t ON t.transaction_id = tl.transaction_id
    CROSS JOIN params p
    WHERE ($1::int IS NULL OR t.financial_year_id = $1)
      AND ($4::int[] IS NULL OR t.voucher_type_id = ANY($4))
      AND ($5::int[] IS NULL OR tl.ledger_id = ANY($5))
      AND t.transaction_date BETWEEN p.date_from AND p.date_to
    GROUP BY tl.ledger_id
)
SELECT
    lo.ledger_id,
     lo.ledger_name, -- ✅ include in final result
    lo.opening_balance,
    CASE WHEN lo.opening_balance > 0 THEN 1
         WHEN lo.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,

    lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS ledger_opening_balance_date_from,
    CASE WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) > 0 THEN 1
         WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) < 0 THEN 2 ELSE 0 END AS ledger_opening_balance_date_from_drcr,

    COALESCE(tp.total_dr,0) AS period_total_dr,
    COALESCE(tp.total_cr,0) AS period_total_cr,

    lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
                      + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS ledger_balance,
    CASE WHEN lo.opening_balance 
              + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
              + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) > 0 THEN 1
         WHEN lo.opening_balance 
              + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
              + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) < 0 THEN 2 ELSE 0 END AS ledger_balance_drcr
FROM ledger_opening lo
LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
ORDER BY lo.ledger_id
LIMIT $6 OFFSET $7;
`;

    const result = await pool.query(query, [
      financial_year_id || null,
      date_from || null,
      date_to || null,
      voucherTypeIds,
      ledgerIds,
      limit,
      offset
    ]);

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching ledger balance:", err);
    res.status(500).json({ error: err.message });
  }
};

const getLedgerList = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT ledger_id, ledger_name
      FROM public.ledger
      ORDER BY ledger_name
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger list:', err);
    res.status(500).json({ error: err.message });
  }
};

const getFinancialYears = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
          fy.financial_year_id, 
          fy.comp_id, 
          fy.start_date, 
          fy.end_date, 
          fy.year_label, 
          fy.is_active, 
          fy.is_locked, 
          fy.created_at, 
          fy.updated_at
       FROM public.financial_year fy
       WHERE fy.is_active = TRUE 
         AND fy.is_locked = FALSE
       ORDER BY fy.start_date ASC`
    );

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
const getVoucherTypes = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
          voucher_type_id, 
          voucher_type_name,
          voucher_type_remarks,
          created_by, 
          updated_by, 
          created_at, 
          updated_at
       FROM public.voucher_types
       ORDER BY voucher_type_name ASC`
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching voucher types:', err.message);
    res.status(500).json({ error: err.message });
  }
};
// // WHERE ($1::int IS NULL OR financial_year_id = $1)

module.exports = { getLedgerBalance,getLedgerList,getLedgerReport,getFinancialYears,getVoucherTypes};




// const getLedger = async (req, res) => {
//   try {
//     const { 
//       financial_year_id, 
//       date_from, 
//       date_to, 
//       voucher_type_id, 
//       ledger_id, 
//       ledger_name, 
//       limit = 10, 
//       offset = 0 
//     } = req.query;

//     const result = await pool.query(
//       `SELECT 
//          COUNT(*) OVER() AS total_records,
//          t.transaction_id,
//          t.voucher_number,
//          t.transaction_date,
//          t.narration AS transaction_narration,
//          vt.voucher_type_name,
//          l.ledger_id,
//          l.ledger_name,
//          tl.transaction_line_id,
//          tl.transaction_type,
//          CASE WHEN tl.transaction_type = 1 THEN tl.transaction_amount ELSE NULL END AS debit_amount,
//          CASE WHEN tl.transaction_type = 2 THEN tl.transaction_amount ELSE NULL END AS credit_amount,
//          COALESCE(tl.attachment, t.transaction_attachment) AS attachment
//        FROM public.transaction t
//        JOIN public.transaction_line tl ON t.transaction_id = tl.transaction_id
//        JOIN public.ledger l ON l.ledger_id = tl.ledger_id
//        JOIN public.voucher_types vt ON vt.voucher_type_id = t.voucher_type_id
//        WHERE ($1::int IS NULL OR t.financial_year_id = $1)
//          AND ($2::date IS NULL OR t.transaction_date >= $2::date)
//          AND ($3::timestamp IS NULL OR t.transaction_date < ($3::timestamp + INTERVAL '1 day'))
//          AND ($4::int IS NULL OR t.voucher_type_id = $4)
//          AND ($5::int IS NULL OR l.ledger_id = $5)
//          AND ($6::text IS NULL OR l.ledger_name ILIKE '%' || $6 || '%')
//        ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id
//        LIMIT $7 OFFSET $8`,
//       [
//         financial_year_id || null, 
//         date_from || null, 
//         date_to || null, 
//         voucher_type_id || null, 
//         ledger_id || null, 
//         ledger_name || null, 
//         limit, 
//         offset
//       ]
//     );

//     res.json({
//       total_records: result.rows.length > 0 ? result.rows[0].total_records : 0,
//       rows: result.rows
//     });
//   } catch (err) {
//     console.error('Error fetching ledger table:', err);
//     res.status(500).json({ error: err.message });
//   }
// };



// const getLedgerBalance = async (req, res) => {
//     try {
//         const {
//             financial_year_id,
//             date_from,
//             date_to,
//             ledger_id,
//             limit = 10,
//             offset = 0
//         } = req.query;

//         const query = `
//     WITH params AS (
//     SELECT 
//         $2::date AS date_from,
//         $3::date AS date_to
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//         END AS opening_balance
//     FROM public.ledger l
// ),
// transactions_before AS (
//     SELECT
//         tl.ledger_id,
//         SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//         SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     CROSS JOIN params p
//     WHERE ($1::int IS NULL OR t.financial_year_id = $1)
//       AND ($2::date IS NULL OR t.transaction_date >= $2::date)
//       AND ($3::date IS NULL OR t.transaction_date < ($3::date + INTERVAL '1 day'))
//       AND ($4::int IS NULL OR tl.ledger_id = $4)
//       AND t.transaction_date < p.date_from
//     GROUP BY tl.ledger_id
// ),
// transactions_in_period AS (
//     SELECT
//         tl.ledger_id,
//         SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//         SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     CROSS JOIN params p
//     WHERE ($1::int IS NULL OR t.financial_year_id = $1)
//       AND ($2::date IS NULL OR t.transaction_date >= $2::date)
//       AND ($3::date IS NULL OR t.transaction_date < ($3::date + INTERVAL '1 day'))
//       AND ($4::int IS NULL OR tl.ledger_id = $4)
//       AND t.transaction_date BETWEEN p.date_from AND p.date_to
//     GROUP BY tl.ledger_id
// )
// SELECT
//     lo.ledger_id,
//     lo.opening_balance,
//     CASE WHEN lo.opening_balance > 0 THEN 1
//          WHEN lo.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,

//     lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS ledger_opening_balance_date_from,
//     CASE WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) > 0 THEN 1
//          WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) < 0 THEN 2 ELSE 0 END AS ledger_opening_balance_date_from_drcr,

//     COALESCE(tp.total_dr,0) AS period_total_dr,
//     COALESCE(tp.total_cr,0) AS period_total_cr,

//     lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//                       + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS ledger_balance,
//     CASE WHEN lo.opening_balance 
//               + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//               + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) > 0 THEN 1
//          WHEN lo.opening_balance 
//               + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//               + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) < 0 THEN 2 ELSE 0 END AS ledger_balance_drcr
// FROM ledger_opening lo
// LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
// LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
// WHERE ($4::int IS NULL OR lo.ledger_id = $4) -- filter at final level too
// ORDER BY lo.ledger_id
// LIMIT $5 OFFSET $6;

//     `;

//         const result = await pool.query(query, [
//             financial_year_id || null,
//             date_from || null,
//             date_to || null,
//             ledger_id || null,
//             limit,
//             offset
//         ]);

//         res.json(result.rows);
//     } catch (err) {
//         console.error('Error fetching ledger balance:', err);
//         res.status(500).json({ error: err.message });
//     }
// };

// const getLedgerReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_ids
//     } = req.body;

//     // Handle empty arrays
//     const voucherIds = voucher_type_ids?.length ? voucher_type_ids : null;
//     const ledgerIds = ledger_ids?.length ? ledger_ids : null;

//     // If no ledgers selected, return empty array
//     if (!ledgerIds) return res.json([]);

//     const result = await pool.query(`
//       WITH params AS (
//     SELECT 
//         $1::int AS financial_year_id,
//         $2::date AS date_from,
//         $3::date AS date_to,
//         $4::int[] AS voucher_type_ids,  -- NULL or empty = all
//         $5::int[] AS ledger_ids         -- NULL or empty = no data
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         l.ledger_name,
//         CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//         END AS opening_balance
//     FROM public.ledger l
//     JOIN params p ON TRUE
//     WHERE l.ledger_id = ANY(p.ledger_ids)  -- if empty, returns no rows
// ),
// transactions_combined AS (
//     SELECT
//         tl.ledger_id,
//         t.transaction_id,
//         t.transaction_date,
//         t.voucher_number,
//         vt.voucher_type_name,
//         t.narration AS transaction_narration,
//         l.ledger_name,
//         tl.transaction_type,
//         tl.transaction_amount,
//         COALESCE(tl.attachment, t.transaction_attachment) AS attachment,
//         CASE WHEN t.transaction_date < p.date_from AND tl.transaction_type = 1 THEN tl.transaction_amount ELSE 0 END AS dr_before,
//         CASE WHEN t.transaction_date < p.date_from AND tl.transaction_type = 2 THEN tl.transaction_amount ELSE 0 END AS cr_before,
//         CASE WHEN t.transaction_date >= p.date_from AND t.transaction_date <= p.date_to AND tl.transaction_type = 1 THEN tl.transaction_amount ELSE 0 END AS dr_period,
//         CASE WHEN t.transaction_date >= p.date_from AND t.transaction_date <= p.date_to AND tl.transaction_type = 2 THEN tl.transaction_amount ELSE 0 END AS cr_period
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     JOIN public.ledger l ON l.ledger_id = tl.ledger_id
//     JOIN public.voucher_types vt ON vt.voucher_type_id = t.voucher_type_id
//     JOIN params p ON TRUE
//     WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//       AND (p.voucher_type_ids IS NULL OR array_length(p.voucher_type_ids,1) = 0 OR t.voucher_type_id = ANY(p.voucher_type_ids))
//       AND (p.ledger_ids IS NOT NULL AND tl.ledger_id = ANY(p.ledger_ids))
// ),
// ledger_summary AS (
//     SELECT
//         lo.ledger_id,
//         lo.ledger_name,
//         lo.opening_balance,
//         SUM(dr_before) AS total_dr_before,
//         SUM(cr_before) AS total_cr_before,
//         SUM(dr_period) AS period_total_dr,
//         SUM(cr_period) AS period_total_cr
//     FROM ledger_opening lo
//     LEFT JOIN transactions_combined tc ON tc.ledger_id = lo.ledger_id
//     GROUP BY lo.ledger_id, lo.ledger_name, lo.opening_balance
// )
// SELECT *
// FROM (
//     SELECT
//         tc.ledger_id,
//         'DETAIL' AS row_type,
//         tc.transaction_date,
//         tc.voucher_number,
//         tc.voucher_type_name,
//         tc.transaction_narration,
//         tc.ledger_name,
//         CASE WHEN tc.transaction_type = 1 THEN tc.transaction_amount ELSE NULL END AS debit_amount,
//         CASE WHEN tc.transaction_type = 2 THEN tc.transaction_amount ELSE NULL END AS credit_amount,
//         tc.attachment,
//         NULL::numeric AS opening_balance,
//         NULL::numeric AS period_total_dr,
//         NULL::numeric AS period_total_cr,
//         NULL::numeric AS ledger_balance
//     FROM transactions_combined tc

//     UNION ALL

//     SELECT
//         ls.ledger_id,
//         'SUMMARY' AS row_type,
//         NULL, NULL, NULL, NULL,
//         ls.ledger_name,
//         NULL, NULL, NULL,
//         ls.opening_balance + COALESCE(ls.total_dr_before,0) - COALESCE(ls.total_cr_before,0) AS opening_balance,
//         COALESCE(ls.period_total_dr,0) AS period_total_dr,
//         COALESCE(ls.period_total_cr,0) AS period_total_cr,
//         ls.opening_balance 
//             + COALESCE(ls.total_dr_before,0) - COALESCE(ls.total_cr_before,0)
//             + COALESCE(ls.period_total_dr,0) - COALESCE(ls.period_total_cr,0) AS ledger_balance
//     FROM ledger_summary ls
// ) t
// ORDER BY ledger_id,
//          CASE row_type WHEN 'DETAIL' THEN 1 ELSE 2 END,
//          transaction_date,
//          voucher_number;

//     `, [financial_year_id, date_from, date_to, voucherIds, ledgerIds]);

//     res.json(result.rows);
//   } catch (err) {
//     console.error('Error fetching ledger report:', err);
//     res.status(500).json({ error: err.message });
//   }
// };

// WITH params AS (
//     SELECT 
//         '2024-09-15'::date AS date_from,
//         '2025-09-26'::date AS date_to
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//         END AS opening_balance
//     FROM public.ledger l
// ),
// transactions_before AS (
//     SELECT
//         tl.ledger_id,
//         SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//         SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     CROSS JOIN params p
//     WHERE t.transaction_date < p.date_from
//     GROUP BY tl.ledger_id
// ),
// transactions_in_period AS (
//     SELECT
//         tl.ledger_id,
//         SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//         SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     CROSS JOIN params p
//     WHERE t.transaction_date BETWEEN p.date_from AND p.date_to
//     GROUP BY tl.ledger_id
// )
// SELECT
//     lo.ledger_id,
    
//     -- Opening Balance
//     lo.opening_balance,
//     CASE 
//         WHEN lo.opening_balance > 0 THEN 1  -- Debit
//         WHEN lo.opening_balance < 0 THEN 2  -- Credit
//         ELSE 0
//     END AS opening_balance_drcr,

//     -- Opening Balance adjusted up to "date_from"
//     lo.opening_balance 
//         + COALESCE(tb.total_dr,0) 
//         - COALESCE(tb.total_cr,0) AS ledger_opening_balance_date_from,
//     CASE 
//         WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) > 0 THEN 1
//         WHEN lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) < 0 THEN 2
//         ELSE 0
//     END AS ledger_opening_balance_date_from_drcr,

//     -- Transactions in selected period
//     COALESCE(tp.total_dr,0) AS period_total_dr,
//     COALESCE(tp.total_cr,0) AS period_total_cr,

//     -- Final Balance at "date_to"
//     lo.opening_balance 
//         + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//         + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS ledger_balance,
//     CASE 
//         WHEN lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) > 0 THEN 1
//         WHEN lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) < 0 THEN 2
//         ELSE 0
//     END AS ledger_balance_drcr

// FROM ledger_opening lo
// LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
// LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
// ORDER BY lo.ledger_id;
