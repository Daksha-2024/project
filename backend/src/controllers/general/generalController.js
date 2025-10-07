const pool = require('../../config/db');

const getTransactionDateRange = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        MIN(transaction_date) AS earliest, 
        MAX(transaction_date) AS latest
      FROM public.transaction
    `);

    const row = result.rows[0] || {};
    res.json({
      earliest: row.earliest || null,
      latest: row.latest || null
    });
  } catch (err) {
    console.error('Error fetching transaction date range:', err);
    res.status(500).json({ error: err.message });
  }
};


module.exports = {
  getTransactionDateRange,
};
