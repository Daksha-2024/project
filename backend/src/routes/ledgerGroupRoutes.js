const express = require('express');
const router = express.Router();
const { getLedgerGroupReport,getFinancialYears,getVoucherTypes,getLedgerGroupList } = require('../controllers/group/ledgerGroupController');

router.post('/report', getLedgerGroupReport);
router.get('/list',getLedgerGroupList);
router.get('/financial-years', getFinancialYears);
router.get('/voucher-types', getVoucherTypes);

module.exports = router;
