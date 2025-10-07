const express = require('express');
const { getLedgerBalance,getLedgerList,getLedgerReport,getFinancialYears,getVoucherTypes} = require('../controllers/ledger/ledgerController');
const router = express.Router();



router.get('/balance', getLedgerBalance);
router.get('/list', getLedgerList); // <-- new endpoint
//router.get('/', getLedger);
router.post('/report', getLedgerReport);
router.get('/report', getLedgerReport);
router.get('/financial-years', getFinancialYears);
router.get('/voucher-types', getVoucherTypes);
module.exports = router;