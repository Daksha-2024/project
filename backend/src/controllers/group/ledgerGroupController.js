
const pool = require('../../config/db');

// const getLedgerGroupReport = async (req, res) => {
//   try {
//     let {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     // Helper to parse query param arrays (comma-separated or array)
//     const parseArray = (param) => {
//       if (!param) return null;
//       if (Array.isArray(param)) return param.map(Number).filter(id => id !== 0);
//       if (typeof param === 'string') return param.split(',').map(Number).filter(id => id !== 0);
//       return null;
//     };

//     const voucherIds = parseArray(voucher_type_ids);
//     const ledgerGroupIds = parseArray(ledger_group_ids);

//     const query = `
//       WITH params AS (
//         SELECT
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT l.ledger_id, l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids)
//       ),
//       transactions_before AS (
//         SELECT tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type=1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type=2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type=1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type=2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date >= p.date_from
//           AND t.transaction_date <= p.date_to
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT lo.ledger_id, lo.ledger_group_id, lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//           + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance)>0 THEN 1 WHEN SUM(lc.opening_balance)<0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from)>0 THEN 1 WHEN SUM(lc.opening_balance_date_from)<0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance)>0 THEN 1 WHEN SUM(lc.balance)<0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids)
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7;
//     `;

//     const result = await pool.query(query, [
//       financial_year_id || null,
//       date_from || null,
//       date_to || null,
//       voucherIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);
//   } catch (err) {
//     console.error('Ledger Group Report Error:', err);
//     res.status(500).json({ error: err.message });
//   }
// };


const getLedgerGroupReport = async (req, res) => {
  try {
    const { date_from, date_to, voucher_type_ids, ledger_group_ids } = req.body;

    const voucherIds = voucher_type_ids?.length ? voucher_type_ids : null;
    const groupIds = ledger_group_ids?.length ? ledger_group_ids : null;

    const query = `
      WITH params AS (
    SELECT
        $1::date AS date_from,
        $2::date AS date_to,
        $3::int[] AS voucher_type_ids,
        $4::int[] AS ledger_group_ids
),
ledger_opening AS (
    SELECT
        l.ledger_id,
        l.ledger_name,
        l.ledger_alias,
        l.ledger_group_id,
        l.ledger_subgroup_id,
        CASE 
            WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
            WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
            ELSE 0
        END AS opening_balance
    FROM public.ledger l
    WHERE ($4 IS NULL OR l.ledger_group_id = ANY($4))  -- filter by ledger_group_ids if provided
),
transactions_before AS (
    SELECT
        tl.ledger_id,
        SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
        SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
    FROM public.transaction_line tl
    JOIN public.transaction t ON t.transaction_id = tl.transaction_id
    CROSS JOIN params p
    WHERE t.transaction_date < p.date_from
      AND ($3 IS NULL OR t.voucher_type_id = ANY($3))  -- filter by voucher_type_ids if provided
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
    WHERE t.transaction_date BETWEEN p.date_from AND p.date_to
      AND ($3 IS NULL OR t.voucher_type_id = ANY($3))  -- filter by voucher_type_ids if provided
    GROUP BY tl.ledger_id
),
ledger_calculated AS (
    SELECT
        lo.ledger_id,
        lo.ledger_name,
        lo.ledger_alias,
        lo.ledger_group_id,
        lo.ledger_subgroup_id,
        lo.opening_balance,
        lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
        COALESCE(tp.total_dr,0) AS period_total_dr,
        COALESCE(tp.total_cr,0) AS period_total_cr,
        lo.opening_balance 
            + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
            + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
    FROM ledger_opening lo
    LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
    LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
),
group_totals AS (
    SELECT
        lg.ledger_group_id,
        lg.ledger_group_name,
        SUM(lc.opening_balance) AS opening_balance,
        SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
        SUM(lc.period_total_dr) AS period_total_dr,
        SUM(lc.period_total_cr) AS period_total_cr,
        SUM(lc.balance) AS balance
    FROM ledger_calculated lc
    JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
    GROUP BY lg.ledger_group_id, lg.ledger_group_name
)
SELECT 
    gt.ledger_group_id AS id,
    gt.ledger_group_name AS ledger_group_name,
    gt.opening_balance,
    CASE WHEN gt.opening_balance > 0 THEN 1 WHEN gt.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
    gt.opening_balance_date_from,
    CASE WHEN gt.opening_balance_date_from > 0 THEN 1 WHEN gt.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
    gt.period_total_dr,
    gt.period_total_cr,
    gt.balance,
    CASE WHEN gt.balance > 0 THEN 1 WHEN gt.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
FROM group_totals gt
ORDER BY ledger_group_name;

    `;

    const result = await pool.query(query, [date_from, date_to, voucherIds, groupIds]);

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger group report:', err);
    res.status(500).json({ error: err.message });
  }
};


const getLedgerGroupList = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT ledger_group_id, ledger_group_name
      FROM public.ledger_group
      ORDER BY ledger_group_name
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger group list:', err);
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

module.exports = { getLedgerGroupReport ,getLedgerGroupList,getFinancialYears,getVoucherTypes};


// const pool = require('../../config/db');

// const getLedgerGroupReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     // Helper to parse array params from query string
//     const parseArrayParam = (param) => {
//       if (!param) return null;
//       if (Array.isArray(param)) return param.map(Number);
//       if (typeof param === 'string') return param.split(',').map(Number);
//       return null;
//     };

//     const cleanIds = (arr) => {
//       if (!arr) return null;
//       const filtered = arr.filter(id => id !== 0);
//       return filtered.length ? filtered : null;
//     };

//     const voucherTypeIds = cleanIds(parseArrayParam(voucher_type_ids));
//     const ledgerGroupIds = cleanIds(parseArrayParam(ledger_group_ids));

//     const query = `
//       WITH params AS (
//         SELECT 
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT
//           l.ledger_id,
//           l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE (p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids))
//       ),
//       transactions_before AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date BETWEEN p.date_from AND p.date_to
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT
//           lo.ledger_id,
//           lo.ledger_group_id,
//           lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT
//         lg.comp_id,
//         lg.final_account_id,
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE (p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids))
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7;
//     `;

//     const result = await pool.query(query, [
//       financial_year_id || null,
//       date_from || null,
//       date_to || null,
//       voucherTypeIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);

//   } catch (err) {
//     console.error("Error fetching ledger group report:", err);
//     res.status(500).json({ error: err.message });
//   }
// };

// module.exports = { getLedgerGroupReport };

// const pool = require('../../config/db');

// const getLedgerGroupReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     // Parse multi-select query parameters
//     const parseArrayParam = (param) => {
//       if (!param) return null;
//       if (Array.isArray(param)) return param.map(Number);
//       if (typeof param === 'string') return param.split(',').map(Number);
//       return null;
//     };

//     const cleanIds = (arr) => {
//       if (!arr) return null;
//       const filtered = arr.filter(id => id !== 0);
//       return filtered.length ? filtered : null;
//     };

//     const voucherTypeIds = cleanIds(parseArrayParam(voucher_type_ids)) || null; // null = select all
//     const ledgerGroupIds = cleanIds(parseArrayParam(ledger_group_ids)) || null; // null = select all

//     const query = `
//       WITH params AS (
//         SELECT 
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT
//           l.ledger_id,
//           l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE (p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids))
//       ),
//       transactions_before AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date BETWEEN p.date_from AND p.date_to
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT
//           lo.ledger_id,
//           lo.ledger_group_id,
//           lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT
//         lg.comp_id,
//         lg.final_account_id,
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE (p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids))
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7;
//     `;

//     const result = await pool.query(query, [
//       financial_year_id || null,
//       date_from || null,
//       date_to || null,
//       voucherTypeIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);

//   } catch (err) {
//     console.error("Error fetching ledger group report:", err);
//     res.status(500).json({ error: err.message });
//   }
// };

// module.exports = { getLedgerGroupReport };



// const getLedgerGroupReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     // Helper: parse comma-separated or array query params
//     const parseArray = (param) => {
//       if (!param) return null;
//       if (Array.isArray(param)) return param.map(Number).filter(id => id !== 0);
//       if (typeof param === 'string') return param.split(',').map(Number).filter(id => id !== 0);
//       return null;
//     };

//     const voucherIds = parseArray(voucher_type_ids);
//     const ledgerGroupIds = parseArray(ledger_group_ids);

//     const query = `
//       WITH params AS (
//         SELECT
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT l.ledger_id, l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids)
//       ),
//       transactions_before AS (
//         SELECT tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type=1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type=2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type=1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type=2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date >= p.date_from
//           AND t.transaction_date <= p.date_to
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT lo.ledger_id, lo.ledger_group_id, lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//           + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance)>0 THEN 1 WHEN SUM(lc.opening_balance)<0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from)>0 THEN 1 WHEN SUM(lc.opening_balance_date_from)<0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance)>0 THEN 1 WHEN SUM(lc.balance)<0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids)
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7
//     `;

//     const result = await pool.query(query, [
//       financial_year_id || null,
//       date_from || null,
//       date_to || null,
//       voucherIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);
//   } catch (err) {
//     console.error('Ledger Group Report Error:', err);
//     res.status(500).json({ error: err.message });
//   }
// };

// const getLedgerGroupReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     const toNull = (val) => (val && val !== 'null' && val !== '' ? val : null);

//     const parseArrayParam = (param) => {
//       if (!param || param === 'null' || param === '') return null;
//       if (Array.isArray(param)) return param.map(Number);
//       if (typeof param === 'string') return param.split(',').map(Number);
//       return null;
//     };

//     const cleanIds = (arr) => {
//       if (!arr) return null;
//       return arr.filter(id => id !== 0); // keep [] if empty
//     };

//     const voucherTypeIds = cleanIds(parseArrayParam(voucher_type_ids));
//     const ledgerGroupIds = cleanIds(parseArrayParam(ledger_group_ids));

//     const query = `
//       WITH params AS (
//         SELECT 
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT
//           l.ledger_id,
//           l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE (
//           p.ledger_group_ids IS NULL
//           OR (array_length(p.ledger_group_ids,1) > 0 AND l.ledger_group_id = ANY(p.ledger_group_ids))
//         )
//       ),
//       transactions_before AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (
//             p.voucher_type_ids IS NULL
//             OR (array_length(p.voucher_type_ids,1) > 0 AND t.voucher_type_id = ANY(p.voucher_type_ids))
//           )
//           AND (p.date_from IS NULL OR t.transaction_date < p.date_from)
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (
//             p.voucher_type_ids IS NULL
//             OR (array_length(p.voucher_type_ids,1) > 0 AND t.voucher_type_id = ANY(p.voucher_type_ids))
//           )
//           AND (p.date_from IS NULL OR t.transaction_date >= p.date_from)
//           AND (p.date_to IS NULL OR t.transaction_date <= p.date_to)
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT
//           lo.ledger_id,
//           lo.ledger_group_id,
//           lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT
//         lg.comp_id,
//         lg.final_account_id,
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE (
//         p.ledger_group_ids IS NULL
//         OR (array_length(p.ledger_group_ids,1) > 0 AND lg.ledger_group_id = ANY(p.ledger_group_ids))
//       )
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7;
//     `;

//     const result = await pool.query(query, [
//       financial_year_id ? Number(financial_year_id) : null,
//       toNull(date_from),
//       toNull(date_to),
//       voucherTypeIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);

//   } catch (err) {
//     console.error("Error fetching ledger group report:", err);
//     res.status(500).json({ error: err.message });
//   }
// };


// const getLedgerGroupReport = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       voucher_type_ids,
//       ledger_group_ids,
//       limit = 10,
//       offset = 0
//     } = req.query;

//     // Parse multi-select query parameters
//     const parseArrayParam = (param) => {
//       if (!param) return null;
//       if (Array.isArray(param)) return param.map(Number);
//       if (typeof param === 'string') return param.split(',').map(Number);
//       return null;
//     };

//     const cleanIds = (arr) => {
//       if (!arr) return null;
//       const filtered = arr.filter(id => id !== 0);
//       // return filtered.length ? filtered : null;
//        return filtered; 
//     };

//     const voucherTypeIds = cleanIds(parseArrayParam(voucher_type_ids));
//     //|| null; // null = select all
//     const ledgerGroupIds = cleanIds(parseArrayParam(ledger_group_ids));
//     //|| null; // null = select all

//     const query = `
//       WITH params AS (
//         SELECT 
//           $1::int AS financial_year_id,
//           $2::date AS date_from,
//           $3::date AS date_to,
//           $4::int[] AS voucher_type_ids,
//           $5::int[] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT
//           l.ledger_id,
//           l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE (p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids))
//       ),
//      transactions_before AS (
//   SELECT
//     tl.ledger_id,
//     SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//     SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//   FROM public.transaction_line tl
//   JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//   CROSS JOIN params p
//   WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//     AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//     AND (p.date_from IS NULL OR t.transaction_date < p.date_from)
//   GROUP BY tl.ledger_id
// ),
// transactions_in_period AS (
//   SELECT
//     tl.ledger_id,
//     SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//     SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//   FROM public.transaction_line tl
//   JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//   CROSS JOIN params p
//   WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//     AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//     AND (p.date_from IS NULL OR t.transaction_date >= p.date_from)
//     AND (p.date_to IS NULL OR t.transaction_date <= p.date_to)
//   GROUP BY tl.ledger_id
// )
// ,
//       ledger_calculated AS (
//         SELECT
//           lo.ledger_id,
//           lo.ledger_group_id,
//           lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT
//         lg.comp_id,
//         lg.final_account_id,
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE (p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids))
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name
//       LIMIT $6 OFFSET $7;
//     `;

//     const result = await pool.query(query, [
//       financial_year_id || null,
//       date_from || null,
//       date_to || null,
//       voucherTypeIds,
//       ledgerGroupIds,
//       limit,
//       offset
//     ]);

//     res.json(result.rows);

//   } catch (err) {
//     console.error("Error fetching ledger group report:", err);
//     res.status(500).json({ error: err.message });
//   }
// };




// WITH params AS (
//         SELECT 
//           2::int AS financial_year_id,
//           '2023-09-15'::date AS date_from,
//           '2026-09-26'::date AS date_to,
//           null::int[] AS voucher_type_ids,
//           null::int[1] AS ledger_group_ids
//       ),
//       ledger_opening AS (
//         SELECT
//           l.ledger_id,
//           l.ledger_group_id,
//           CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//           END AS opening_balance
//         FROM public.ledger l
//         CROSS JOIN params p
//         WHERE (p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids))
//       ),
//       transactions_before AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//       ),
//       transactions_in_period AS (
//         SELECT
//           tl.ledger_id,
//           SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//           SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//           AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//           AND t.transaction_date BETWEEN p.date_from AND p.date_to
//         GROUP BY tl.ledger_id
//       ),
//       ledger_calculated AS (
//         SELECT
//           lo.ledger_id,
//           lo.ledger_group_id,
//           lo.opening_balance,
//           lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//           COALESCE(tp.total_dr,0) AS period_total_dr,
//           COALESCE(tp.total_cr,0) AS period_total_cr,
//           lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//       )
//       SELECT
//         lg.comp_id,
//         lg.final_account_id,
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance,
//         CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//       FROM ledger_calculated lc
//       JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//       CROSS JOIN params p
//       WHERE (p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids))
//       GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
//       ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name




// WITH params AS (
//     SELECT 
//         null::int  AS financial_year_id,
//         '2023-09-15'::date AS date_from,
//         '2025-09-26'::date AS date_to,
//         null::int[] AS voucher_type_ids,
//         null::int[] AS ledger_group_ids
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         l.ledger_group_id,
//         CASE 
//             WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//             WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//             ELSE 0
//         END AS opening_balance
//     FROM public.ledger l
//     CROSS JOIN params p
//     WHERE (p.ledger_group_ids IS NULL OR l.ledger_group_id = ANY(p.ledger_group_ids))
// ),
// transactions_before AS (
//     SELECT
//         tl.ledger_id,
//         SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//         SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//     FROM public.transaction_line tl
//     JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//     CROSS JOIN params p
//     WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//       AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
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
//     WHERE (p.financial_year_id IS NULL OR t.financial_year_id = p.financial_year_id)
//       AND (p.voucher_type_ids IS NULL OR t.voucher_type_id = ANY(p.voucher_type_ids))
//       AND t.transaction_date BETWEEN p.date_from AND p.date_to
//     GROUP BY tl.ledger_id
// ),
// ledger_calculated AS (
//     SELECT
//         lo.ledger_id,
//         lo.ledger_group_id,
//         lo.opening_balance,
//         lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//         COALESCE(tp.total_dr,0) AS period_total_dr,
//         COALESCE(tp.total_cr,0) AS period_total_cr,
//         lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//     FROM ledger_opening lo
//     LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//     LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
// )
// SELECT
//     lg.comp_id,
//     lg.final_account_id,
//     lg.ledger_group_id,
//     lg.ledger_group_name,
//     SUM(lc.opening_balance) AS opening_balance,
//     CASE WHEN SUM(lc.opening_balance) > 0 THEN 1 WHEN SUM(lc.opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//     SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//     CASE WHEN SUM(lc.opening_balance_date_from) > 0 THEN 1 WHEN SUM(lc.opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//     SUM(lc.period_total_dr) AS period_total_dr,
//     SUM(lc.period_total_cr) AS period_total_cr,
//     SUM(lc.balance) AS balance,
//     CASE WHEN SUM(lc.balance) > 0 THEN 1 WHEN SUM(lc.balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
// FROM ledger_calculated lc
// JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
// CROSS JOIN params p
// WHERE (p.ledger_group_ids IS NULL OR lg.ledger_group_id = ANY(p.ledger_group_ids))
// GROUP BY lg.comp_id, lg.final_account_id, lg.ledger_group_id, lg.ledger_group_name
// ORDER BY lg.comp_id, lg.final_account_id, lg.ledger_group_name;



// WITH params AS (
//     SELECT 
//         '2024-09-15'::date AS date_from,
//         '2025-09-26'::date AS date_to
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         l.ledger_name,
//         l.ledger_alias,
//         l.ledger_group_id,
//         l.ledger_subgroup_id,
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
// ),
// ledger_calculated AS (
//     SELECT
//         lo.ledger_id,
//         lo.ledger_name,
//         lo.ledger_alias,
//         lo.ledger_group_id,
//         lo.ledger_subgroup_id,

//         -- Opening
//         lo.opening_balance,
//         lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,

//         -- Period
//         COALESCE(tp.total_dr,0) AS period_total_dr,
//         COALESCE(tp.total_cr,0) AS period_total_cr,

//         -- Closing
//         lo.opening_balance 
//             + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0)
//             + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//     FROM ledger_opening lo
//     LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//     LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
// ),

// -- Group totals
// group_totals AS (
//     SELECT
//         lg.ledger_group_id,
//         lg.ledger_group_name,
//         SUM(lc.opening_balance) AS opening_balance,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance
//     FROM ledger_calculated lc
//     JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//     GROUP BY lg.ledger_group_id, lg.ledger_group_name
// )
// SELECT 
//     gt.ledger_group_id AS id,
//     gt.ledger_group_name AS name,
//     gt.opening_balance,
//     CASE WHEN gt.opening_balance > 0 THEN 1 WHEN gt.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//     gt.opening_balance_date_from,
//     CASE WHEN gt.opening_balance_date_from > 0 THEN 1 WHEN gt.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//     gt.period_total_dr,
//     gt.period_total_cr,
//     gt.balance,
//     CASE WHEN gt.balance > 0 THEN 1 WHEN gt.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
// FROM group_totals gt
// ORDER BY name;




// WITH params AS (
//     SELECT 
//         '2024-09-15'::date AS date_from,
//         '2025-09-26'::date AS date_to
// ),
// ledger_opening AS (
//     SELECT
//         l.ledger_id,
//         l.ledger_name,
//         l.ledger_alias,
//         l.ledger_group_id,
//         l.ledger_subgroup_id,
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
//     lg.ledger_group_name,
//     lsg.ledger_subgroup_name,
//     lo.ledger_id,
//     lo.ledger_name,
//     lo.ledger_alias,

//     -- Opening Balance (from master)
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
// LEFT JOIN public.ledger_subgroup lsg ON lsg.ledger_subgroup_id = lo.ledger_subgroup_id
// LEFT JOIN public.ledger_group lg ON lg.ledger_group_id = lo.ledger_group_id
// ORDER BY lg.ledger_group_name, lsg.ledger_subgroup_name, lo.ledger_name;
