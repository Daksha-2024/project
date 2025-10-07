const express = require('express');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// configure upload storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// Import controller functions
const { createReceiptEntry,getReceiptById,createReceiptlist,deleteReceiptEntry ,getNextVoucherNumber, editReceiptEntry } = require('../controllers/entryform/ReceiptEntryController');

// Route to create a new receipt
router.post('/create', createReceiptEntry);

// Route to edit an existing receipt
router.put('/edit/:transaction_id', editReceiptEntry);

router.get('/next-voucher', getNextVoucherNumber);

// GET /api/receiptsingle/list
router.get('/list', createReceiptlist);

// Route to fetch single receipt by transaction_id
router.get('/single/:transaction_id', getReceiptById); // ✅ new route

// Route to soft delete a receipt
router.delete('/delete/:transaction_id', deleteReceiptEntry);

// Upload API
router.post('/upload', upload.array('files'), (req, res) => {
  const files = req.files.map(f => ({
    file_name: f.originalname,
    file_path: `/uploads/${f.filename}`,
    file_type: f.mimetype,
    remarks: ''
  }));
  res.json(files); // return metadata to frontend
});

module.exports = router;
