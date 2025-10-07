const pool = require('../../config/db');

// Get all voucher types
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

module.exports = { getVoucherTypes };
