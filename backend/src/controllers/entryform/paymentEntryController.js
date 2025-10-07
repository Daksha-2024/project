const pool = require('../../config/db');

const createPaymentEntry = async (req, res) => {
  let {
    transaction_date,
    narration,
    created_by,
    dr_lines = [],
    cr_lines = [],
    attachments = []
  } = req.body;

  // ------------------- VALIDATION -------------------
  if (!transaction_date || !created_by) {
    return res.status(400).json({ error: 'transaction_date and created_by are required' });
  }

  if (!Array.isArray(dr_lines) || !Array.isArray(cr_lines)) {
    return res.status(400).json({ error: 'dr_lines and cr_lines must be arrays' });
  }

  for (const line of [...dr_lines, ...cr_lines]) {
    if (!line.ledger_id || line.amount == null) {
      return res.status(400).json({ error: 'Each transaction line must have ledger_id and amount' });
    }
    if (Number(line.amount) <= 0) {
      return res.status(400).json({ error: 'Transaction amounts must be positive' });
    }
  }

  const totalDr = dr_lines.reduce((sum, l) => sum + Number(l.amount), 0);
  const totalCr = cr_lines.reduce((sum, l) => sum + Number(l.amount), 0);
  if (totalDr !== totalCr) {
    return res.status(400).json({ error: 'Debit and Credit totals must match' });
  }

  const drLedgerIds = dr_lines.map(l => l.ledger_id);
  const crLedgerIds = cr_lines.map(l => l.ledger_id);
  if (new Set(drLedgerIds).size !== drLedgerIds.length ||
      new Set(crLedgerIds).size !== crLedgerIds.length) {
    return res.status(400).json({ error: 'Duplicate ledgers in DR/CR lines not allowed' });
  }

  const affectedLedgerIds = Array.from(new Set([...drLedgerIds, ...crLedgerIds]));

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const voucher_type_id = 2; // PAYMENT
    const comp_id = 1;

    // ------------------- FINANCIAL YEAR -------------------
    let fyResult = await client.query(`
      SELECT financial_year_id FROM public.financial_year
      WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
      LIMIT 1
    `, [comp_id, transaction_date]);

    let financial_year_id;
    if (fyResult.rowCount === 0) {
      const txDate = new Date(transaction_date);
      const fyStart = `${txDate.getFullYear()}-04-01`;
      const fyEnd = `${txDate.getFullYear() + 1}-03-31`;
      const year_label = `${txDate.getFullYear()}-${txDate.getFullYear() + 1}`;

      const insertFy = await client.query(`
        INSERT INTO public.financial_year(comp_id, start_date, end_date, year_label, is_active, is_locked, created_at, updated_at)
        VALUES ($1,$2,$3,$4,TRUE,FALSE,NOW(),NOW())
        ON CONFLICT (comp_id, year_label) DO UPDATE
          SET updated_at = NOW()
        RETURNING financial_year_id
      `, [comp_id, fyStart, fyEnd, year_label]);

      financial_year_id = insertFy.rows[0].financial_year_id;
    } else {
      financial_year_id = fyResult.rows[0].financial_year_id;
    }

    // ------------------- BACK-DATE CHECK -------------------
    const lastTxResult = await client.query(`
      SELECT transaction_date, voucher_number
      FROM public.transaction
      WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3 AND is_deleted=FALSE
      ORDER BY transaction_date DESC, transaction_id DESC
      LIMIT 1
    `, [comp_id, financial_year_id, voucher_type_id]);

    if (lastTxResult.rowCount > 0) {
      const lastTx = lastTxResult.rows[0];
      if (new Date(transaction_date) < new Date(lastTx.transaction_date)) {
        throw new Error(`Transaction not allowed: back-date entries blocked. Last voucher: ${lastTx.voucher_number}`);
      }
    }

    // ------------------- VOUCHER NUMBER -------------------
    let vncResult = await client.query(`
      SELECT * FROM public.voucher_number_config
      WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
    `, [comp_id, financial_year_id, voucher_type_id]);

    if (vncResult.rowCount === 0) {
      await client.query(`
        INSERT INTO public.voucher_number_config(comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number)
        VALUES ($1,$2,$3,'PMT-','',1)
      `, [comp_id, financial_year_id, voucher_type_id]);
    }

    vncResult = await client.query(`
      SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
      FROM public.voucher_number_config vnc
      LEFT JOIN public.voucher_sequence vs
        ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
      WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
      LIMIT 1
    `, [comp_id, financial_year_id, voucher_type_id]);

    const { prefix, suffix, current_number } = vncResult.rows[0];
    const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

    // ------------------- INSERT TRANSACTION -------------------
    const txResult = await client.query(`
      INSERT INTO public.transaction(
        financial_year_id, comp_id, voucher_type_id, voucher_number,
        transaction_date, narration, is_locked, created_by, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
      RETURNING transaction_id
    `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

    const transaction_id = txResult.rows[0].transaction_id;

    // ------------------- INSERT TRANSACTION LINES -------------------
    for (const line of dr_lines) {
      await client.query(`
        INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
        VALUES ($1,$2,$3,1,$4)
      `, [transaction_id, line.ledger_id, line.amount, narration]);
    }

    for (const line of cr_lines) {
      await client.query(`
        INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
        VALUES ($1,$2,$3,2,$4)
      `, [transaction_id, line.ledger_id, line.amount, narration]);
    }

    // ------------------- RECALCULATE LEDGERS -------------------
    for (const ledger_id of affectedLedgerIds) {
      const updateSql = `
        WITH opening AS (
          SELECT COALESCE(ledger_opening_balance,0) *
                 CASE WHEN ledger_opening_balance_drcr=1 THEN 1
                      WHEN ledger_opening_balance_drcr=2 THEN -1
                      ELSE 0 END AS opening_balance
          FROM public.ledger WHERE ledger_id=$1
        ),
        tx_sum AS (
          SELECT COALESCE(SUM(
            CASE WHEN tl.transaction_type=1 THEN tl.transaction_amount
                 WHEN tl.transaction_type=2 THEN -tl.transaction_amount
                 ELSE 0 END
          ),0) AS tx_balance
          FROM public.transaction_line tl
          JOIN public.transaction t ON t.transaction_id=tl.transaction_id
          WHERE tl.ledger_id=$1 AND t.financial_year_id=$2 AND t.is_deleted=FALSE
        ),
        computed AS (
          SELECT COALESCE(o.opening_balance,0) + COALESCE(t.tx_balance,0) AS new_balance
          FROM opening o CROSS JOIN tx_sum t
        )
        UPDATE public.ledger l
        SET ledger_amount = COALESCE(c.new_balance,0),
            ledger_amount_drcr = CASE WHEN COALESCE(c.new_balance,0) >= 0 THEN 1 ELSE 2 END,
            updated_by = $3,
            updated_at = NOW()
        FROM computed c
        WHERE l.ledger_id=$1;
      `;
      await client.query(updateSql, [ledger_id, financial_year_id, created_by]);
    }

    // ------------------- UPDATE VOUCHER SEQUENCE -------------------
    await client.query(`
      INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
      VALUES ($1,$2,$3,$4)
      ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
      DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
    `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

    // ------------------- INSERT ATTACHMENTS -------------------
    if (attachments.length) {
      for (const file of attachments) {
        const attResult = await client.query(`
          INSERT INTO public.attachment(reference_type, reference_id, file_name, file_path, file_type, file_uploaded_at, file_remarks)
          VALUES ('transaction',$1,$2,$3,$4,NOW(),$5)
          RETURNING attachment_id
        `, [transaction_id, file.file_name, file.file_path, file.file_type, file.remarks]);

        const attachment_id = attResult.rows[0].attachment_id;

        await client.query(`
          INSERT INTO public.attachment_reference(attachment_id, reference_type, reference_id)
          VALUES ($1,'transaction',$2)
        `, [attachment_id, transaction_id]);
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, transaction_id, voucher_number });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating payment:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

const getNextVoucherNumber = async (req, res) => {
  const client = await pool.connect();
  try {
    const comp_id = 1;
    const voucher_type_id = 2; // PAYMENT
    const { transaction_date } = req.query; // optional date filter

    // find financial year for date
    const fyResult = await client.query(`
      SELECT financial_year_id 
      FROM public.financial_year
      WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
      LIMIT 1
    `, [comp_id, transaction_date || new Date()]);

    if (fyResult.rowCount === 0) {
      return res.status(400).json({ error: 'No financial year found for given date' });
    }
    const financial_year_id = fyResult.rows[0].financial_year_id;

    // fetch config + current sequence
    const vncResult = await client.query(`
      SELECT vnc.prefix, vnc.suffix,
             COALESCE(vs.current_number, vnc.start_number) AS current_number
      FROM public.voucher_number_config vnc
      LEFT JOIN public.voucher_sequence vs
        ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
      WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
      LIMIT 1
    `, [comp_id, financial_year_id, voucher_type_id]);

    if (vncResult.rowCount === 0) {
      return res.status(400).json({ error: 'Payment Voucher number config not found' });
    }

    const { prefix, suffix, current_number } = vncResult.rows[0];
    const nextVoucherNumber = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

    res.json({ voucher_number: nextVoucherNumber, financial_year_id });
  } catch (err) {
    console.error('Error fetching next payment voucher:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

const createPaymentlist = async (req, res) => {
  try {
    const {
      financial_year_id,
      date_from,
      date_to,
      search,
      limit = 25,
      offset = 0,
    } = req.query;

    const result = await pool.query(
      `
      SELECT 
        t.transaction_id,
        t.voucher_number,
        t.transaction_date,
        t.narration AS transaction_narration,
        vt.voucher_type_name,
        l.ledger_name,
        tl.transaction_line_id,
        tl.transaction_type,
        CASE WHEN tl.transaction_type = 1 THEN tl.transaction_amount ELSE NULL END AS debit_amount,
        CASE WHEN tl.transaction_type = 2 THEN tl.transaction_amount ELSE NULL END AS credit_amount,
        COALESCE(
          json_agg(
            DISTINCT jsonb_build_object(
              'attachment_id', att.attachment_id,
              'file_name', att.file_name,
              'file_path', att.file_path,
              'file_type', att.file_type,
              'remarks', att.file_remarks
            )
          ) FILTER (WHERE att.attachment_id IS NOT NULL),
          '[]'
        ) AS attachments
      FROM public.transaction t
      JOIN public.transaction_line tl 
        ON t.transaction_id = tl.transaction_id AND tl.is_deleted = FALSE
      JOIN public.ledger l 
        ON l.ledger_id = tl.ledger_id
      JOIN public.voucher_types vt 
        ON vt.voucher_type_id = t.voucher_type_id
      LEFT JOIN public.attachment_reference ar 
        ON ar.reference_type = 'transaction' 
       AND ar.reference_id = t.transaction_id 
       AND ar.is_deleted = FALSE
      LEFT JOIN public.attachment att 
        ON att.attachment_id = ar.attachment_id AND att.is_deleted = FALSE
      WHERE t.comp_id = 1
        AND t.voucher_type_id = 2
        AND t.is_deleted = FALSE
        AND ($1::int IS NULL OR t.financial_year_id = $1)
        AND ($2::date IS NULL OR t.transaction_date >= $2::date)
        AND ($3::date IS NULL OR t.transaction_date <= $3::date)
        AND (
          $4::text IS NULL OR
          t.voucher_number::text ILIKE '%' || $4 || '%' OR
          t.narration ILIKE '%' || $4 || '%' OR
          l.ledger_name ILIKE '%' || $4 || '%'
        )
      GROUP BY t.transaction_id, t.voucher_number, t.transaction_date, t.narration, vt.voucher_type_name, l.ledger_name, tl.transaction_line_id, tl.transaction_type, tl.transaction_amount
      ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id
      LIMIT $5 OFFSET $6
      `,
      [
        financial_year_id || null,
        date_from || null,
        date_to || null,
        search || null,
        limit,
        offset,
      ]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error in createReceiptlist:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = { createPaymentEntry,createPaymentlist, getNextVoucherNumber};