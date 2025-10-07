const express = require('express');

const router = express.Router();

const { getTrialBalanceReport } = require('../controllers/trial-balance/trial-balanceController');

router.post('/', getTrialBalanceReport);



module.exports = router;
