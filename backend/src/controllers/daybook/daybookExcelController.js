// controllers/daybookExcelController.js
const { generateDaybookExcel } = require('../daybook/services/daybookExcelService'); // optional service layer

// ✅ Handles Excel export
const exportDaybookExcel = async (req, res) => {
  try {
    const excelBuffer = await generateDaybookExcel(req.body);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=daybook.xlsx');
    res.send(excelBuffer);
  } catch (err) {
    console.error('Error generating Excel:', err);
    res.status(500).json({ message: 'Error generating Excel', error: err.message });
  }
};

module.exports = { exportDaybookExcel };
