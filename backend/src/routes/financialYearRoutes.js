const express = require('express');
const router = express.Router();
const { getFinancialYears } = require('../controllers/financial-year/financialYearController');

router.get('/', getFinancialYears);

module.exports = router;
