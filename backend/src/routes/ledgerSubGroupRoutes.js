const express = require('express');

const router = express.Router();

const { getLedgerSubGroupReport,getLedgerSubGroupList } = require('../controllers/subgroup/ledger-subgroupController');

router.post('/report', getLedgerSubGroupReport);
router.get('/list', getLedgerSubGroupList);


module.exports = router;
