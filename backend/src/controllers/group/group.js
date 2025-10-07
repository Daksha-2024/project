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



//group,subgroup,ledger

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
// -- Subgroup totals
// subgroup_totals AS (
//     SELECT
//         lsg.ledger_subgroup_id,
//         lsg.ledger_subgroup_name,
//         lsg.ledger_group_id,
//         SUM(lc.opening_balance) AS opening_balance,
//         SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//         SUM(lc.period_total_dr) AS period_total_dr,
//         SUM(lc.period_total_cr) AS period_total_cr,
//         SUM(lc.balance) AS balance
//     FROM ledger_calculated lc
//     JOIN public.ledger_subgroup lsg ON lsg.ledger_subgroup_id = lc.ledger_subgroup_id
//     GROUP BY lsg.ledger_subgroup_id, lsg.ledger_subgroup_name, lsg.ledger_group_id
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
// -- Final output
// SELECT 
//     'LEDGER' AS level,
//     lc.ledger_id AS id,
//     lc.ledger_name AS name,
//     lc.opening_balance,
//     CASE WHEN lc.opening_balance > 0 THEN 1 WHEN lc.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//     lc.opening_balance_date_from,
//     CASE WHEN lc.opening_balance_date_from > 0 THEN 1 WHEN lc.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//     lc.period_total_dr,
//     lc.period_total_cr,
//     lc.balance,
//     CASE WHEN lc.balance > 0 THEN 1 WHEN lc.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
// FROM ledger_calculated lc

// UNION ALL
// SELECT 
//     'SUBGROUP' AS level,
//     st.ledger_subgroup_id AS id,
//     st.ledger_subgroup_name AS name,
//     st.opening_balance,
//     CASE WHEN st.opening_balance > 0 THEN 1 WHEN st.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//     st.opening_balance_date_from,
//     CASE WHEN st.opening_balance_date_from > 0 THEN 1 WHEN st.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//     st.period_total_dr,
//     st.period_total_cr,
//     st.balance,
//     CASE WHEN st.balance > 0 THEN 1 WHEN st.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
// FROM subgroup_totals st

// UNION ALL
// SELECT 
//     'GROUP' AS level,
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
// ORDER BY level, name;
