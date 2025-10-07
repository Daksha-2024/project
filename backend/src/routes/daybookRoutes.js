// routes/daybook.js
const express = require('express');
const { getDaybook} = require('../controllers/daybook/daybookController');
//,printDaybook,exportDaybookExcel
const {printDaybook} = require('../controllers/daybook/daybookPdfController')
const {exportDaybookExcel} = require('../controllers/daybook/daybookExcelController')
const router = express.Router();

router.get('/', getDaybook);
// ✅ Print PDF
router.post('/print', printDaybook);

// ✅ Excel export
router.post('/excel',exportDaybookExcel);

module.exports = router;
