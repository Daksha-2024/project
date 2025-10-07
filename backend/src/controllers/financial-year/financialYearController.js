// const pool = require('../config/db');

// const getFinancialYears = async (req, res) => {
//   try {
//     const { year_label, date_from, date_to, voucher_type_name } = req.query;

//     const result = await pool.query(
//       `SELECT 
//           fy.financial_year_id, 
//           fy.comp_id, 
//           fy.start_date, 
//           fy.end_date, 
//           fy.year_label, 
//           fy.is_active, 
//           fy.is_locked, 
//           fy.created_at, 
//           fy.updated_at
//        FROM public.financial_year fy
//        LEFT JOIN public.transaction t 
//           ON fy.financial_year_id = t.financial_year_id
//        LEFT JOIN public.voucher_types vt 
//           ON vt.voucher_type_id = t.voucher_type_id
//        WHERE ($1::text IS NULL OR fy.year_label ILIKE '%' || $1 || '%')
//          AND ($2::date IS NULL OR fy.start_date >= $2)
//          AND ($3::date IS NULL OR fy.end_date   <= $3)
//          AND ($4::text IS NULL OR vt.voucher_type_name ILIKE '%' || $4 || '%')
//        GROUP BY 
//           fy.financial_year_id, fy.comp_id, fy.start_date, fy.end_date,
//           fy.year_label, fy.is_active, fy.is_locked, fy.created_at, fy.updated_at
//        ORDER BY fy.start_date DESC`,
//       [year_label || null, date_from || null, date_to || null, voucher_type_name || null]
//     );

//     res.json(result.rows);
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// };


// module.exports = { getFinancialYears };


const pool = require('../../config/db');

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

module.exports = { getFinancialYears };
