const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const pool = require('../src/config/db'); // ✅ auto-select local or Render
const userRoutes = require('./routes/userRoutes');
const daybookRoutes = require('./routes/daybookRoutes');
const financialYearRoutes = require('./routes/financialYearRoutes');
const voucherTypeRoutes = require('./routes/voucherTypes');
const ledgerRoutes =require('./routes/ledgerRoutes');
const ledgerGroupRoutes =require('./routes/ledgerGroupRoutes');
const ledgerSubGroupReport =require('./routes/ledgerSubGroupRoutes');
const trialBalanceReport =require('./routes/trialbalanceRoutes');
const receiptRouter = require('./routes/receiptRoutes');
const paymentRouter = require('./routes/paymentRoutes');
const generalRouter = require('./routes/generalRoutes')
const voucherNumberRoutes = require('./routes/voucherNumberRoutes');

const app = express();

app.use(helmet());
app.use(morgan('combined'));
app.use(cors());
app.use(express.json());

// 🔹 User API routes
app.use('/api/users', userRoutes);
app.use('/api/daybook', daybookRoutes);
app.use('/api/financial-years', financialYearRoutes);
app.use('/api/voucher-types', voucherTypeRoutes);
app.use('/api/ledger',ledgerRoutes);
app.use('/api/ledgerGroupReport',ledgerGroupRoutes);
app.use('/api/ledgerSubGroupReport',ledgerSubGroupReport);
app.use('/api/trialBalanceReport',trialBalanceReport);
app.use('/api/receipt', receiptRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/general', generalRouter);
app.use('/api/voucher-number', voucherNumberRoutes);

// 🔹 Root route
app.get("/", (req, res) => {
  res.json({ message: "Backend running 🚀" });
});

// 🔹 DB health-check route
app.get("/db-check", async (req, res) => {
  try {
    const tablesResult = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';"
    );

    // Optional: Get row count per table
    const rowCounts = {};
    for (let row of tablesResult.rows) {
      const tableName = row.table_name;
      const countResult = await pool.query(`SELECT COUNT(*) FROM ${tableName}`);
      rowCounts[tableName] = parseInt(countResult.rows[0].count, 10);
    }

    res.json({
      status: 'ok',
      db: process.env.NODE_ENV === 'production' ? 'Render Internal' : 'Local/External',
      tables: tablesResult.rows.map(r => r.table_name),
      rowCounts,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
