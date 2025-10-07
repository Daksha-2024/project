const pool = require('../../config/db');

const getLedgerSubGroupReport = async (req, res) => {
  try {
    const {
      financial_year_id,
      date_from,
      date_to,
      voucher_type_ids,
      ledger_subgroup_ids
    } = req.body;

    const voucherIds = voucher_type_ids?.length ? voucher_type_ids : null;
    const subgroupIds = ledger_subgroup_ids?.length ? ledger_subgroup_ids : null;

    // If no ledger_subgroup_ids provided, allow all (don't block)
    // Comment out next line if you want to allow all subgroups
    // if (!subgroupIds) return res.json([]);

    const query = `
      WITH params AS (
        SELECT
          $1::date AS date_from,
          $2::date AS date_to,
          $3::int[] AS voucher_type_ids,
          $4::int[] AS ledger_subgroup_ids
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
        CROSS JOIN params p
        WHERE (l.ledger_subgroup_id = ANY(p.ledger_subgroup_ids) OR p.ledger_subgroup_ids IS NULL)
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
          AND (t.voucher_type_id = ANY(p.voucher_type_ids) OR p.voucher_type_ids IS NULL)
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
          AND (t.voucher_type_id = ANY(p.voucher_type_ids) OR p.voucher_type_ids IS NULL)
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
          lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) 
            + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
        FROM ledger_opening lo
        LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
        LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
      ),
      subgroup_totals AS (
        SELECT
          lsg.ledger_subgroup_id,
          lsg.ledger_subgroup_name,
          lsg.ledger_group_id,
          SUM(lc.opening_balance) AS opening_balance,
          SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
          SUM(lc.period_total_dr) AS period_total_dr,
          SUM(lc.period_total_cr) AS period_total_cr,
          SUM(lc.balance) AS balance
        FROM ledger_calculated lc
        JOIN public.ledger_subgroup lsg ON lsg.ledger_subgroup_id = lc.ledger_subgroup_id
        GROUP BY lsg.ledger_subgroup_id, lsg.ledger_subgroup_name, lsg.ledger_group_id
      )
      SELECT 
        st.ledger_subgroup_id AS id,
        st.ledger_subgroup_name AS ledger_subgroup_name,
        st.opening_balance,
        CASE WHEN st.opening_balance > 0 THEN 1 WHEN st.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
        st.opening_balance_date_from,
        CASE WHEN st.opening_balance_date_from > 0 THEN 1 WHEN st.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
        st.period_total_dr,
        st.period_total_cr,
        st.balance,
        CASE WHEN st.balance > 0 THEN 1 WHEN st.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
      FROM subgroup_totals st
      ORDER BY st.ledger_subgroup_name;
    `;

    const result = await pool.query(query, [date_from, date_to, voucherIds, subgroupIds]);

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger subgroup report:', err);
    res.status(500).json({ error: err.message });
  }
};


const getLedgerSubGroupList = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT ledger_subgroup_id, ledger_subgroup_name
      FROM public.ledger_subgroup
      ORDER BY ledger_subgroup_name
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching ledger subgroup list:', err);
    res.status(500).json({ error: err.message });
  }
};
 
module.exports = { getLedgerSubGroupReport ,getLedgerSubGroupList};
