const express = require('express');
const { getVoucherTypes } = require('../controllers/voucher-type/voucherTypeController');

const router = express.Router();

// GET /api/voucher-types
router.get('/', getVoucherTypes);

module.exports = router;
