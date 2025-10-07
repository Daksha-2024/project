const express = require('express');
const router = express.Router();
const {
  getVoucherNumberList,
  createVoucherNumber
} = require('../controllers/VoucherNumber/VoucherNumberController');

// GET /api/voucher-numbers?comp_id=&financial_year_id=&voucher_type_id=
router.get('/list', getVoucherNumberList);

// POST /api/voucher-number
router.post('/create', createVoucherNumber);

module.exports = router;
