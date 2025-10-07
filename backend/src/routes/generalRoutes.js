const express = require('express');
const router = express.Router();

const {getTransactionDateRange} = require('../controllers/general/generalController');

router.get('/date-range', getTransactionDateRange);

module.exports = router;