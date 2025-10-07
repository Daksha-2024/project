    // const pool = require('../../config/db');

    // const gettrialBalanceReport = async (req, res) => {
    // try {
    //     const { date_from, date_to } = req.body;

    //     const query = `WITH params AS (
    //     SELECT 
    //         $1::date AS date_from,
    //         $2::date AS date_to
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
    // -- Final unified output
    // SELECT 
    //     'L' AS row_type,
    //     lc.ledger_group_id,
    //     lc.ledger_subgroup_id,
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
    //     'S' AS row_type,
    //     st.ledger_group_id,
    //     st.ledger_subgroup_id,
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
    //     'G' AS row_type,
    //     gt.ledger_group_id,
    //     NULL AS ledger_subgroup_id,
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

    // ORDER BY 
    //     COALESCE(ledger_group_id, 0),                -- Group first
    //     COALESCE(ledger_subgroup_id, 0),             -- Then subgroup
    //     row_type DESC,                               -- G → S → L
    //     name;

    //     `;



    //     const result = await pool.query(query, [date_from, date_to]);
    //     res.json(result.rows);

    // } catch (err) {
    //     console.error('Error fetching trial balance report:', err);
    //     res.status(500).json({ error: err.message });
    // }
    // };

//     const getTrialBalanceReport = async (req, res) => {
//   try {
//     const { date_from, date_to } = req.body;

//     const query = `
//     WITH params AS (
//         SELECT $1::date AS date_from, $2::date AS date_to
//     ),
//     ledger_opening AS (
//         SELECT
//             l.ledger_id,
//             l.ledger_name,
//             l.ledger_alias,
//             l.ledger_group_id,
//             l.ledger_subgroup_id,
//             CASE 
//                 WHEN l.ledger_opening_balance_drcr = 1 THEN l.ledger_opening_balance
//                 WHEN l.ledger_opening_balance_drcr = 2 THEN -l.ledger_opening_balance
//                 ELSE 0
//             END AS opening_balance
//         FROM public.ledger l
//     ),
//     transactions_before AS (
//         SELECT
//             tl.ledger_id,
//             SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//             SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE t.transaction_date < p.date_from
//         GROUP BY tl.ledger_id
//     ),
//     transactions_in_period AS (
//         SELECT
//             tl.ledger_id,
//             SUM(CASE WHEN tl.transaction_type = 1 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_dr,
//             SUM(CASE WHEN tl.transaction_type = 2 THEN COALESCE(tl.transaction_amount,0) ELSE 0 END) AS total_cr
//         FROM public.transaction_line tl
//         JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//         CROSS JOIN params p
//         WHERE t.transaction_date BETWEEN p.date_from AND p.date_to
//         GROUP BY tl.ledger_id
//     ),
//     ledger_calculated AS (
//         SELECT
//             lo.ledger_id,
//             lo.ledger_name,
//             lo.ledger_alias,
//             lo.ledger_group_id,
//             lo.ledger_subgroup_id,
//             lo.opening_balance,
//             lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) AS opening_balance_date_from,
//             COALESCE(tp.total_dr,0) AS period_total_dr,
//             COALESCE(tp.total_cr,0) AS period_total_cr,
//             lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
//         FROM ledger_opening lo
//         LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
//         LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
//     ),
//     subgroup_totals AS (
//         SELECT
//             lsg.ledger_subgroup_id,
//             lsg.ledger_subgroup_name,
//             lsg.ledger_group_id,
//             SUM(lc.opening_balance) AS opening_balance,
//             SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//             SUM(lc.period_total_dr) AS period_total_dr,
//             SUM(lc.period_total_cr) AS period_total_cr,
//             SUM(lc.balance) AS balance
//         FROM ledger_calculated lc
//         JOIN public.ledger_subgroup lsg ON lsg.ledger_subgroup_id = lc.ledger_subgroup_id
//         GROUP BY lsg.ledger_subgroup_id, lsg.ledger_subgroup_name, lsg.ledger_group_id
//     ),
//     group_totals AS (
//         SELECT
//             lg.ledger_group_id,
//             lg.ledger_group_name,
//             SUM(lc.opening_balance) AS opening_balance,
//             SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
//             SUM(lc.period_total_dr) AS period_total_dr,
//             SUM(lc.period_total_cr) AS period_total_cr,
//             SUM(lc.balance) AS balance
//         FROM ledger_calculated lc
//         JOIN public.ledger_group lg ON lg.ledger_group_id = lc.ledger_group_id
//         GROUP BY lg.ledger_group_id, lg.ledger_group_name
//     ),
//     grand_total AS (
//         SELECT
//             'T'::text AS row_type,
//             NULL::int AS ledger_group_id,
//             NULL::int AS ledger_subgroup_id,
//             0::int AS id,
//             NULL::int AS parent_id,
//             'Grand Total'::text AS name,
//             SUM(ABS(opening_balance)) AS opening_balance,
//             CASE WHEN SUM(opening_balance) > 0 THEN 1 WHEN SUM(opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//             SUM(ABS(opening_balance_date_from)) AS opening_balance_date_from,
//             CASE WHEN SUM(opening_balance_date_from) > 0 THEN 1 WHEN SUM(opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//             SUM(period_total_dr) AS period_total_dr,
//             SUM(period_total_cr) AS period_total_cr,
//             SUM(ABS(balance)) AS balance,
//             CASE WHEN SUM(balance) > 0 THEN 1 WHEN SUM(balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
//         FROM group_totals
//     )

//     SELECT * FROM (
//         SELECT 
//             'L' AS row_type,
//             lc.ledger_group_id,
//             lc.ledger_subgroup_id,
//             lc.ledger_id AS id,
//             lc.ledger_subgroup_id AS parent_id,
//             lc.ledger_name AS name,
//             ABS(lc.opening_balance) AS opening_balance,
//             CASE WHEN lc.opening_balance > 0 THEN 1 WHEN lc.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//             ABS(lc.opening_balance_date_from) AS opening_balance_date_from,
//             CASE WHEN lc.opening_balance_date_from > 0 THEN 1 WHEN lc.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//             lc.period_total_dr AS period_total_dr,
//             lc.period_total_cr AS period_total_cr,
//             ABS(lc.balance) AS balance,
//             CASE WHEN lc.balance > 0 THEN 1 WHEN lc.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
//         FROM ledger_calculated lc

//         UNION ALL

//         SELECT 
//             'S' AS row_type,
//             st.ledger_group_id,
//             st.ledger_subgroup_id,
//             st.ledger_subgroup_id AS id,
//             st.ledger_group_id AS parent_id,
//             st.ledger_subgroup_name AS name,
//             ABS(st.opening_balance) AS opening_balance,
//             CASE WHEN st.opening_balance > 0 THEN 1 WHEN st.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//             ABS(st.opening_balance_date_from) AS opening_balance_date_from,
//             CASE WHEN st.opening_balance_date_from > 0 THEN 1 WHEN st.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//             st.period_total_dr,
//             st.period_total_cr,
//             ABS(st.balance) AS balance,
//             CASE WHEN st.balance > 0 THEN 1 WHEN st.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
//         FROM subgroup_totals st

//         UNION ALL

//         SELECT 
//             'G' AS row_type,
//             gt.ledger_group_id,
//             NULL::int AS ledger_subgroup_id,
//             gt.ledger_group_id AS id,
//             NULL::int AS parent_id,
//             gt.ledger_group_name AS name,
//             ABS(gt.opening_balance) AS opening_balance,
//             CASE WHEN gt.opening_balance > 0 THEN 1 WHEN gt.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
//             ABS(gt.opening_balance_date_from) AS opening_balance_date_from,
//             CASE WHEN gt.opening_balance_date_from > 0 THEN 1 WHEN gt.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
//             gt.period_total_dr,
//             gt.period_total_cr,
//             ABS(gt.balance) AS balance,
//             CASE WHEN gt.balance > 0 THEN 1 WHEN gt.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
//         FROM group_totals gt

//         UNION ALL

//         SELECT * FROM grand_total
//     ) AS t
//     ORDER BY 
//         COALESCE(ledger_group_id,0),
//         COALESCE(ledger_subgroup_id,0),
//         CASE 
//             WHEN row_type='T' THEN 3
//             WHEN row_type='G' THEN 2
//             WHEN row_type='S' THEN 1
//             WHEN row_type='L' THEN 0
//         END DESC,
//         name;
//     `;

//     const { rows } = await pool.query(query, [date_from, date_to]);
//     res.json(rows);

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: err.message });
//   }
// };


//     module.exports = { getTrialBalanceReport };
const pool = require('../../config/db');

const getTrialBalanceReport = async (req, res) => {
  try {
    const { date_from, date_to } = req.body;

    const query = `
    WITH params AS (
        SELECT $1::date AS date_from, $2::date AS date_to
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
            lo.opening_balance + COALESCE(tb.total_dr,0) - COALESCE(tb.total_cr,0) + COALESCE(tp.total_dr,0) - COALESCE(tp.total_cr,0) AS balance
        FROM ledger_opening lo
        LEFT JOIN transactions_before tb ON tb.ledger_id = lo.ledger_id
        LEFT JOIN transactions_in_period tp ON tp.ledger_id = lo.ledger_id
    ),
    subgroup_totals AS (
    SELECT
        COALESCE(lc.ledger_subgroup_id, -1) AS ledger_subgroup_id,
        COALESCE(lsg.ledger_subgroup_name, 'No Subgroup') AS ledger_subgroup_name,
        COALESCE(lc.ledger_group_id, -1) AS ledger_group_id,
        SUM(lc.opening_balance) AS opening_balance,
        SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
        SUM(lc.period_total_dr) AS period_total_dr,
        SUM(lc.period_total_cr) AS period_total_cr,
        SUM(lc.balance) AS balance
    FROM ledger_calculated lc
    LEFT JOIN public.ledger_subgroup lsg 
      ON lsg.ledger_subgroup_id = lc.ledger_subgroup_id
    GROUP BY COALESCE(lc.ledger_subgroup_id, -1), COALESCE(lsg.ledger_subgroup_name, 'No Subgroup'), COALESCE(lc.ledger_group_id, -1)
),

group_totals AS (
    SELECT
        COALESCE(lc.ledger_group_id, -1) AS ledger_group_id,
        COALESCE(lg.ledger_group_name, 'No Group') AS ledger_group_name,
        SUM(lc.opening_balance) AS opening_balance,
        SUM(lc.opening_balance_date_from) AS opening_balance_date_from,
        SUM(lc.period_total_dr) AS period_total_dr,
        SUM(lc.period_total_cr) AS period_total_cr,
        SUM(lc.balance) AS balance
    FROM ledger_calculated lc
    LEFT JOIN public.ledger_group lg 
      ON lg.ledger_group_id = lc.ledger_group_id
    GROUP BY COALESCE(lc.ledger_group_id, -1), COALESCE(lg.ledger_group_name, 'No Group')
)


    SELECT * FROM (
        -- Ledger rows
        SELECT 
            'L'::text AS row_type,
            lc.ledger_group_id,
            lc.ledger_subgroup_id,
            lc.ledger_id AS id,
            lc.ledger_subgroup_id AS parent_id,
            lc.ledger_name AS name,
            ABS(lc.opening_balance)::numeric AS opening_balance,
            CASE WHEN lc.opening_balance > 0 THEN 1 WHEN lc.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
            ABS(lc.opening_balance_date_from)::numeric AS opening_balance_date_from,
            CASE WHEN lc.opening_balance_date_from > 0 THEN 1 WHEN lc.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
            lc.period_total_dr::numeric AS period_total_dr,
            lc.period_total_cr::numeric AS period_total_cr,
            ABS(lc.balance)::numeric AS balance,
            CASE WHEN lc.balance > 0 THEN 1 WHEN lc.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
        FROM ledger_calculated lc

        UNION ALL

        -- Subgroup totals
        SELECT 
            'S'::text AS row_type,
            st.ledger_group_id,
            st.ledger_subgroup_id,
            st.ledger_subgroup_id AS id,
            st.ledger_group_id AS parent_id,
            st.ledger_subgroup_name AS name,
            ABS(st.opening_balance)::numeric AS opening_balance,
            CASE WHEN st.opening_balance > 0 THEN 1 WHEN st.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
            ABS(st.opening_balance_date_from)::numeric AS opening_balance_date_from,
            CASE WHEN st.opening_balance_date_from > 0 THEN 1 WHEN st.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
            st.period_total_dr::numeric,
            st.period_total_cr::numeric,
            ABS(st.balance)::numeric AS balance,
            CASE WHEN st.balance > 0 THEN 1 WHEN st.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
        FROM subgroup_totals st

        UNION ALL

        -- Group totals
        SELECT 
            'G'::text AS row_type,
            gt.ledger_group_id,
            NULL::int AS ledger_subgroup_id,
            gt.ledger_group_id AS id,
            NULL::int AS parent_id,
            gt.ledger_group_name AS name,
            ABS(gt.opening_balance)::numeric AS opening_balance,
            CASE WHEN gt.opening_balance > 0 THEN 1 WHEN gt.opening_balance < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
            ABS(gt.opening_balance_date_from)::numeric AS opening_balance_date_from,
            CASE WHEN gt.opening_balance_date_from > 0 THEN 1 WHEN gt.opening_balance_date_from < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
            gt.period_total_dr::numeric,
            gt.period_total_cr::numeric,
            ABS(gt.balance)::numeric AS balance,
            CASE WHEN gt.balance > 0 THEN 1 WHEN gt.balance < 0 THEN 2 ELSE 0 END AS balance_drcr
        FROM group_totals gt

        UNION ALL

        -- Grand total
        SELECT
            'T'::text AS row_type,
            NULL::int AS ledger_group_id,
            NULL::int AS ledger_subgroup_id,
            0::int AS id,
            NULL::int AS parent_id,
            'Grand Total'::text AS name,
            SUM(ABS(opening_balance))::numeric AS opening_balance,
            CASE WHEN SUM(opening_balance) > 0 THEN 1 WHEN SUM(opening_balance) < 0 THEN 2 ELSE 0 END AS opening_balance_drcr,
            SUM(ABS(opening_balance_date_from))::numeric AS opening_balance_date_from,
            CASE WHEN SUM(opening_balance_date_from) > 0 THEN 1 WHEN SUM(opening_balance_date_from) < 0 THEN 2 ELSE 0 END AS opening_balance_date_from_drcr,
            SUM(period_total_dr)::numeric AS period_total_dr,
            SUM(period_total_cr)::numeric AS period_total_cr,
            SUM(ABS(balance))::numeric AS balance,
            CASE WHEN SUM(balance) > 0 THEN 1 WHEN SUM(balance) < 0 THEN 2 ELSE 0 END AS balance_drcr
        FROM group_totals
    ) AS t
    ORDER BY 
        COALESCE(ledger_group_id,0),
        COALESCE(ledger_subgroup_id,0),
        CASE 
            WHEN row_type='T' THEN 3
            WHEN row_type='G' THEN 2
            WHEN row_type='S' THEN 1
            WHEN row_type='L' THEN 0
        END DESC,
        name;
    `;

    const { rows } = await pool.query(query, [date_from, date_to]);
    res.json(rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getTrialBalanceReport };
