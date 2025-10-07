// controllers/daybookPdfController.js
const { generateDaybookPdf } = require('../daybook/services/daybookPdfService'); // optional service layer

// ✅ Handles PDF print/export
const printDaybook = async (req, res) => {
  try {
    const pdfBuffer = await generateDaybookPdf(req.body); // pass filters/date range
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=daybook.pdf');
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Error generating PDF:', err);
    res.status(500).json({ message: 'Error generating PDF', error: err.message });
  }
};

module.exports = { printDaybook };
