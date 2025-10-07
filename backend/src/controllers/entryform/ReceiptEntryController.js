const pool = require('../../config/db');

const createReceiptEntry = async (req, res) => {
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

    const voucher_type_id = 1; // RECEIPT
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
  INSERT INTO public.voucher_number_config(
    comp_id, financial_year_id, voucher_type_id,
    prefix, suffix, start_number, period_type, created_by
  )
  VALUES ($1,$2,$3,'RCPT-','',1,'continuous',$4)
  RETURNING config_id
`, [comp_id, financial_year_id, voucher_type_id, created_by]);

    }

    vncResult = await client.query(`
  SELECT vnc.config_id, vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
  FROM public.voucher_number_config vnc
  LEFT JOIN public.voucher_sequence vs
    ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
  WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
  LIMIT 1
`, [comp_id, financial_year_id, voucher_type_id]);


    const { config_id, prefix, suffix, current_number } = vncResult.rows[0];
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
    // await client.query(`
    //   INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
    //   VALUES ($1,$2,$3,$4)
    //   ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
    //   DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
    // `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);
    await client.query(`
  INSERT INTO public.voucher_sequence(config_id, comp_id, financial_year_id, voucher_type_id, current_number)
  VALUES ($1,$2,$3,$4,$5)
  ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
  DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
`, [config_id, comp_id, financial_year_id, voucher_type_id, current_number + 1]);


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
    console.error('Error creating receipt:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

const createReceiptlist = async (req, res) => {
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
        AND t.voucher_type_id = 1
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

const getNextVoucherNumber = async (req, res) => {
  const client = await pool.connect();
  try {
    const comp_id = 1;
    const voucher_type_id = 1; // RECEIPT
    const { transaction_date } = req.query;
    const txDate = transaction_date || new Date();

    // ------------------- FIND FINANCIAL YEAR -------------------
    const fyResult = await client.query(`
      SELECT financial_year_id 
      FROM public.financial_year
      WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
      LIMIT 1
    `, [comp_id, txDate]);

    if (fyResult.rowCount === 0) {
      return res.status(400).json({ error: 'No financial year found for given date' });
    }
    const financial_year_id = fyResult.rows[0].financial_year_id;

    // ------------------- FIND OR CREATE CONFIG -------------------
    let vncResult = await client.query(`
  SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
  FROM public.voucher_number_config vnc
  LEFT JOIN public.voucher_sequence vs
    ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
  WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
  LIMIT 1
`, [comp_id, financial_year_id, voucher_type_id]);


    // Auto-create default config if missing
    if (vncResult.rowCount === 0) {
      const insertConfig = await client.query(`
        INSERT INTO public.voucher_number_config
          (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type, created_by)
        VALUES ($1, $2, $3, 'RCPT/', '', 1, 'continuous', 1)
        RETURNING config_id, prefix, suffix, start_number, period_type
      `, [comp_id, financial_year_id, voucher_type_id]);
      vncResult = insertConfig;
    }

    const config = vncResult.rows[0];

    // ------------------- FIND OR CREATE SEQUENCE -------------------
    let seqResult = await client.query(`
      SELECT current_number 
      FROM public.voucher_sequence
      WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
      LIMIT 1
    `, [comp_id, financial_year_id, voucher_type_id]);

    let current_number;
    if (seqResult.rowCount === 0) {
      await client.query(`
        INSERT INTO public.voucher_sequence
          (config_id, comp_id, financial_year_id, voucher_type_id, current_number)
        VALUES ($1,$2,$3,$4,$5)
      `, [config.config_id, comp_id, financial_year_id, voucher_type_id, config.start_number]);

      current_number = config.start_number;
    } else {
      current_number = seqResult.rows[0].current_number;
    }

    const nextVoucherNumber = `${config.prefix || ''}${String(current_number).padStart(5, '0')}${config.suffix || ''}`;

    res.json({
      voucher_number: nextVoucherNumber,
      financial_year_id,
      period_type: config.period_type,
    });
  } catch (err) {
    console.error('Error fetching next voucher:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

const editReceiptEntry = async (req, res) => {
  let {
    transaction_id,
    transaction_date,
    narration,
    updated_by,
    dr_lines = [], // [{ ledger_id, amount }]
    cr_lines = [], // [{ ledger_id, amount }]
    attachments = [] // [{ file_name, file_path, file_type, remarks }]
  } = req.body;

  // ------------------- BASE VALIDATION -------------------
  if (!transaction_id || !transaction_date || !updated_by) {
    return res.status(400).json({ error: 'transaction_id, transaction_date, and updated_by are required' });
  }

  if (!Array.isArray(dr_lines) || !Array.isArray(cr_lines)) {
    return res.status(400).json({ error: 'dr_lines and cr_lines must be arrays' });
  }

  for (const line of [...dr_lines, ...cr_lines]) {
    if (!line.ledger_id || line.amount == null) {
      return res.status(400).json({ error: 'Each transaction line must have ledger_id and amount' });
    }
  }

  // ------------------- ADDITIONAL VALIDATION -------------------
  const totalDr = dr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const totalCr = cr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);

  if (totalDr !== totalCr) {
    return res.status(400).json({ error: 'Debit and Credit totals must match' });
  }

  for (const line of [...dr_lines, ...cr_lines]) {
    if (Number(line.amount) <= 0) {
      return res.status(400).json({ error: 'Transaction amounts must be positive' });
    }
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

    // ------------------- FETCH EXISTING TRANSACTION -------------------
    const txResult = await client.query(`
      SELECT financial_year_id, comp_id, voucher_type_id, voucher_number
      FROM public.transaction
      WHERE transaction_id = $1
    `, [transaction_id]);

    if (txResult.rowCount === 0) {
      throw new Error('Transaction not found');
    }

    const { financial_year_id, comp_id, voucher_type_id, voucher_number } = txResult.rows[0];

    // ------------------- CHECK BACK-DATE -------------------
    const lastTxResult = await client.query(`
      SELECT transaction_date, voucher_number
      FROM public.transaction
      WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3 AND transaction_id <> $4
      ORDER BY transaction_date DESC, transaction_id DESC
      LIMIT 1
    `, [comp_id, financial_year_id, voucher_type_id, transaction_id]);

    if (lastTxResult.rowCount > 0) {
      const lastTx = lastTxResult.rows[0];
      const lastDate = new Date(lastTx.transaction_date);
      const currentDate = new Date(transaction_date);

      if (currentDate < lastDate) {
        throw new Error(`Transaction not allowed: back-date entries are blocked. 
Last voucher: ${lastTx.voucher_number} dated ${lastDate.toISOString().split('T')[0]}`);
      }
    }

    // ------------------- UPDATE TRANSACTION HEADER -------------------
    await client.query(`
      UPDATE public.transaction
      SET transaction_date=$1, narration=$2, updated_by=$3, updated_at=NOW()
      WHERE transaction_id=$4
    `, [transaction_date, narration, updated_by, transaction_id]);

    // ------------------- DELETE EXISTING TRANSACTION LINES -------------------
    await client.query(`
      DELETE FROM public.transaction_line WHERE transaction_id=$1
    `, [transaction_id]);

    // ------------------- INSERT NEW TRANSACTION LINES -------------------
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

    // ------------------- RECALCULATE LEDGER BALANCES -------------------
    for (const ledger_id of affectedLedgerIds) {
      const updateSql = `
       WITH opening AS (
          SELECT
            COALESCE(ledger_opening_balance, 0) *
            CASE 
              WHEN ledger_opening_balance_drcr = 1 THEN 1 
              WHEN ledger_opening_balance_drcr = 2 THEN -1 
              ELSE 0 
            END AS opening_balance
          FROM public.ledger
          WHERE ledger_id = $1
        ),
        tx_sum AS (
          SELECT
            COALESCE(SUM(
              CASE 
                WHEN tl.transaction_type = 1 THEN tl.transaction_amount
                WHEN tl.transaction_type = 2 THEN -tl.transaction_amount
                ELSE 0 
              END
            ), 0) AS tx_balance
          FROM public.transaction_line tl
          JOIN public.transaction t ON t.transaction_id = tl.transaction_id
          WHERE tl.ledger_id = $1
            AND t.financial_year_id = $2
        ),
        computed AS (
          SELECT (COALESCE(o.opening_balance,0) + COALESCE(t.tx_balance,0)) AS new_balance
          FROM opening o CROSS JOIN tx_sum t
        )
        UPDATE public.ledger l
        SET
          ledger_amount = COALESCE(c.new_balance,0),
          ledger_amount_drcr = CASE WHEN COALESCE(c.new_balance,0) >= 0 THEN 1 ELSE 2 END,
          updated_by = $3,
          updated_at = NOW()
        FROM computed c
        WHERE l.ledger_id = $1;
      `;
      await client.query(updateSql, [ledger_id, financial_year_id, updated_by]);
    }

    // ------------------- HANDLE ATTACHMENTS -------------------
    // delete existing references first (optional: or mark inactive)
    await client.query(`DELETE FROM public.attachment_reference WHERE reference_type='transaction' AND reference_id=$1`, [transaction_id]);

    if (attachments && attachments.length) {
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
    console.error('Error editing receipt:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};
const getReceiptById = async (req, res) => {
  const { transaction_id } = req.params;

  if (!transaction_id) {
    return res.status(400).json({ error: 'transaction_id is required' });
  }

  try {
    const result = await pool.query(
      `
      SELECT 
        t.transaction_id,
        t.voucher_number,
        t.transaction_date,
        t.narration AS transaction_narration,
        vt.voucher_type_name,
        tl.transaction_line_id,
        tl.ledger_id,
        l.ledger_name,
        tl.transaction_amount,
        tl.transaction_type,
        tl.transaction_narration AS line_narration,
        att.attachment_id,
        att.file_name,
        att.file_path,
        att.file_type,
        att.file_remarks
      FROM public.transaction t
      JOIN public.transaction_line tl ON t.transaction_id = tl.transaction_id
      JOIN public.ledger l ON l.ledger_id = tl.ledger_id
      JOIN public.voucher_types vt ON vt.voucher_type_id = t.voucher_type_id
      LEFT JOIN public.attachment_reference ar 
             ON ar.reference_type='transaction' AND ar.reference_id = t.transaction_id
      LEFT JOIN public.attachment att 
             ON att.attachment_id = ar.attachment_id
      WHERE t.transaction_id = $1
      ORDER BY tl.transaction_line_id
      `,
      [transaction_id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // Transform rows into DR/CR lines and attachments
    const rows = result.rows;
    const transaction = {
      transaction_id: rows[0].transaction_id,
      voucher_number: rows[0].voucher_number,
      transaction_date: rows[0].transaction_date,
      narration: rows[0].transaction_narration,
      voucher_type_name: rows[0].voucher_type_name,
      dr_lines: [],
      cr_lines: [],
      attachments: []
    };

    const attachmentMap = new Map(); // prevent duplicates

    rows.forEach(row => {
      const line = {
        transaction_line_id: row.transaction_line_id,
        ledger_id: row.ledger_id,
        ledger_name: row.ledger_name,
        amount: Number(row.transaction_amount),
        transaction_type: row.transaction_type,
        line_narration: row.line_narration
      };

      if (row.transaction_type === 1) transaction.dr_lines.push(line);
      else if (row.transaction_type === 2) transaction.cr_lines.push(line);

      if (row.attachment_id && !attachmentMap.has(row.attachment_id)) {
        transaction.attachments.push({
          attachment_id: row.attachment_id,
          file_name: row.file_name,
          file_path: row.file_path,
          file_type: row.file_type,
          remarks: row.file_remarks
        });
        attachmentMap.set(row.attachment_id, true);
      }
    });

    res.json(transaction);

  } catch (err) {
    console.error('Error fetching receipt by ID:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const deleteReceiptEntry = async (req, res) => {
  const transaction_id = req.params.transaction_id;  // ✅ from params
  const { deleted_by } = req.body;                  // ✅ from body

  if (!transaction_id || !deleted_by) {
    return res.status(400).json({ error: 'transaction_id and deleted_by are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Mark transaction as deleted
    await client.query(
      `UPDATE public.transaction
       SET is_deleted = TRUE, updated_by = $2, updated_at = NOW()
       WHERE transaction_id = $1`,
      [transaction_id, deleted_by]
    );

    // Mark transaction lines as deleted
    await client.query(
      `UPDATE public.transaction_line
       SET is_deleted = TRUE
       WHERE transaction_id = $1`,
      [transaction_id]
    );

    // Mark attachments and references as deleted
    const attResult = await client.query(
      `SELECT attachment_id FROM public.attachment_reference
       WHERE reference_type='transaction' AND reference_id=$1`,
      [transaction_id]
    );

    const attachmentIds = attResult.rows.map(r => r.attachment_id);

    if (attachmentIds.length > 0) {
      await client.query(
        `UPDATE public.attachment
         SET is_deleted = TRUE
         WHERE attachment_id = ANY($1::int[])`,
        [attachmentIds]
      );

      await client.query(
        `UPDATE public.attachment_reference
         SET is_deleted = TRUE
         WHERE reference_type='transaction' AND reference_id=$1`,
        [transaction_id]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, transaction_id });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error deleting receipt:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

function validateTransactionLines(dr_lines = [], cr_lines = []) {
  if (!Array.isArray(dr_lines) || !Array.isArray(cr_lines)) {
    throw new Error('dr_lines and cr_lines must be arrays');
  }

  for (const line of [...dr_lines, ...cr_lines]) {
    if (!line.ledger_id || line.amount == null) {
      throw new Error('Each transaction line must have ledger_id and amount');
    }
    if (Number(line.amount) <= 0) {
      throw new Error('Transaction amounts must be positive');
    }
  }

  const totalDr = dr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const totalCr = cr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  if (totalDr !== totalCr) throw new Error('Debit and Credit totals must match');

  const drLedgerIds = dr_lines.map(l => l.ledger_id);
  const crLedgerIds = cr_lines.map(l => l.ledger_id);

  if (new Set(drLedgerIds).size !== drLedgerIds.length ||
    new Set(crLedgerIds).size !== crLedgerIds.length) {
    throw new Error('Duplicate ledgers in DR/CR lines not allowed');
  }

  return Array.from(new Set([...drLedgerIds, ...crLedgerIds]));
}
// Insert transaction lines
async function insertTransactionLines(client, transaction_id, dr_lines = [], cr_lines = [], narration) {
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
}
// Recalculate ledger balances
async function recalculateLedgerBalances(client, ledgerIds, financial_year_id, userId) {
  for (const ledger_id of ledgerIds) {
    const updateSql = `
      WITH opening AS (
        SELECT COALESCE(ledger_opening_balance, 0) *
          CASE WHEN ledger_opening_balance_drcr = 1 THEN 1 
               WHEN ledger_opening_balance_drcr = 2 THEN -1 
               ELSE 0 END AS opening_balance
        FROM public.ledger
        WHERE ledger_id = $1
      ),
      tx_sum AS (
        SELECT COALESCE(SUM(
          CASE WHEN tl.transaction_type = 1 THEN tl.transaction_amount
               WHEN tl.transaction_type = 2 THEN -tl.transaction_amount
               ELSE 0 END
        ),0) AS tx_balance
        FROM public.transaction_line tl
        JOIN public.transaction t ON t.transaction_id = tl.transaction_id
        WHERE tl.ledger_id = $1 AND t.financial_year_id = $2
      ),
      computed AS (
        SELECT (COALESCE(o.opening_balance,0) + COALESCE(t.tx_balance,0)) AS new_balance
        FROM opening o CROSS JOIN tx_sum t
      )
      UPDATE public.ledger l
      SET
        ledger_amount = COALESCE(c.new_balance,0),
        ledger_amount_drcr = CASE WHEN COALESCE(c.new_balance,0) >= 0 THEN 1 ELSE 2 END,
        updated_by = $3,
        updated_at = NOW()
      FROM computed c
      WHERE l.ledger_id = $1;
    `;
    await client.query(updateSql, [ledger_id, financial_year_id, userId]);
  }
}
// Insert attachments
async function insertAttachments(client, transaction_id, attachments = []) {
  if (!attachments.length) return;

  // delete old references first
  await client.query(`DELETE FROM public.attachment_reference WHERE reference_type='transaction' AND reference_id=$1`, [transaction_id]);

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

module.exports = { createReceiptEntry, createReceiptlist, deleteReceiptEntry, getNextVoucherNumber, editReceiptEntry, getReceiptById };



// const createReceiptEntry = async (req, res) => {
//   const {
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines = [],
//     cr_lines = [],
//     attachments = []
//   } = req.body;

//   if (!transaction_date || !created_by) return res.status(400).json({ error: 'transaction_date and created_by are required' });

//   const affectedLedgerIds = validateTransactionLines(dr_lines, cr_lines);

//   const client = await pool.connect();
//   try {
//     await client.query('BEGIN');

//     // financial_year_id, voucher_type_id, comp_id, voucher_number logic (same as before)...

//     // Insert transaction
//     const txResult = await client.query(`
//       INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number,
//         transaction_date, narration, is_locked, created_by, created_at
//       ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
//       RETURNING transaction_id
//     `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

//     const transaction_id = txResult.rows[0].transaction_id;

//     await insertTransactionLines(client, transaction_id, dr_lines, cr_lines, narration);
//     await recalculateLedgerBalances(client, affectedLedgerIds, financial_year_id, created_by);
//     await insertAttachments(client, transaction_id, attachments);

//     // voucher_sequence update...

//     await client.query('COMMIT');
//     res.json({ success: true, transaction_id, voucher_number });

//   } catch (err) {
//     await client.query('ROLLBACK');
//     console.error('Error creating receipt:', err);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };
// const editReceiptEntry = async (req, res) => {
//   const {
//     transaction_id,
//     transaction_date,
//     narration,
//     updated_by,
//     dr_lines = [],
//     cr_lines = [],
//     attachments = []
//   } = req.body;

//   if (!transaction_id || !transaction_date || !updated_by) return res.status(400).json({ error: 'transaction_id, transaction_date, and updated_by are required' });

//   const affectedLedgerIds = validateTransactionLines(dr_lines, cr_lines);

//   const client = await pool.connect();
//   try {
//     await client.query('BEGIN');

//     const txResult = await client.query(`
//       SELECT financial_year_id, comp_id, voucher_type_id, voucher_number
//       FROM public.transaction
//       WHERE transaction_id = $1
//     `, [transaction_id]);

//     if (txResult.rowCount === 0) throw new Error('Transaction not found');
//     const { financial_year_id, voucher_number } = txResult.rows[0];

//     // back-date check logic...

//     // update transaction header
//     await client.query(`
//       UPDATE public.transaction
//       SET transaction_date=$1, narration=$2, updated_by=$3, updated_at=NOW()
//       WHERE transaction_id=$4
//     `, [transaction_date, narration, updated_by, transaction_id]);

//     // delete old lines, insert new
//     await insertTransactionLines(client, transaction_id, dr_lines, cr_lines, narration);

//     // recalc ledgers & attachments
//     await recalculateLedgerBalances(client, affectedLedgerIds, financial_year_id, updated_by);
//     await insertAttachments(client, transaction_id, attachments);

//     await client.query('COMMIT');
//     res.json({ success: true, transaction_id, voucher_number });

//   } catch (err) {
//     await client.query('ROLLBACK');
//     console.error('Error editing receipt:', err);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };

// const createReceiptEntry = async (req, res) => {
//   let {
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines = [], // [{ ledger_id, amount }]
//     cr_lines = [], // [{ ledger_id, amount }]
//     attachments = [] // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//   // ------------------- BASE VALIDATION -------------------
//   if (!transaction_date || !created_by) {
//     return res.status(400).json({ error: 'transaction_date and created_by are required' });
//   }

//   if (!Array.isArray(dr_lines) || !Array.isArray(cr_lines)) {
//     return res.status(400).json({ error: 'dr_lines and cr_lines must be arrays' });
//   }

//   for (const line of [...dr_lines, ...cr_lines]) {
//     if (!line.ledger_id || line.amount == null) {
//       return res.status(400).json({ error: 'Each transaction line must have ledger_id and amount' });
//     }
//   }

//   // ------------------- ADDITIONAL VALIDATION -------------------
//   const totalDr = dr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
//   const totalCr = cr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);

//   if (totalDr !== totalCr) {
//     return res.status(400).json({ error: 'Debit and Credit totals must match' });
//   }

//   for (const line of [...dr_lines, ...cr_lines]) {
//     if (Number(line.amount) <= 0) {
//       return res.status(400).json({ error: 'Transaction amounts must be positive' });
//     }
//   }

//   const drLedgerIds = dr_lines.map(l => l.ledger_id);
//   const crLedgerIds = cr_lines.map(l => l.ledger_id);
//   if (new Set(drLedgerIds).size !== drLedgerIds.length ||
//     new Set(crLedgerIds).size !== crLedgerIds.length) {
//     return res.status(400).json({ error: 'Duplicate ledgers in DR/CR lines not allowed' });
//   }

//   // collect affected ledgers for later recalculation
//   const affectedLedgerIds = Array.from(new Set([...drLedgerIds, ...crLedgerIds]));

//   const client = await pool.connect();

//   try {
//     await client.query('BEGIN');

//     // 1. Hardcode voucher_type_id and comp_id
//     const voucher_type_id = 1; // RECEIPT
//     const comp_id = 1;

//     // 2. Determine or create financial_year_id based on transaction_date
//     let fyResult = await client.query(`
//       SELECT financial_year_id FROM public.financial_year
//       WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
//       LIMIT 1
//     `, [comp_id, transaction_date]);

//     let financial_year_id;
//     if (fyResult.rowCount === 0) {
//       const txDate = new Date(transaction_date);
//       const fyStart = `${txDate.getFullYear()}-04-01`;
//       const fyEnd = `${txDate.getFullYear() + 1}-03-31`;
//       const year_label = `${txDate.getFullYear()}-${txDate.getFullYear() + 1}`;

//       const insertFy = await client.query(`
//   INSERT INTO public.financial_year(
//     comp_id, start_date, end_date, year_label, is_active, is_locked, created_at, updated_at
//   ) VALUES ($1,$2,$3,$4,TRUE,FALSE,NOW(),NOW())
//   ON CONFLICT (comp_id, year_label) DO UPDATE
//     SET updated_at = NOW()
//   RETURNING financial_year_id
// `, [comp_id, fyStart, fyEnd, year_label]);


//       financial_year_id = insertFy.rows[0].financial_year_id;
//     } else {
//       financial_year_id = fyResult.rows[0].financial_year_id;
//     }
//     // 2b. Enforce chronological order for voucher numbering
//     const lastTxResult = await client.query(`
//   SELECT transaction_date, voucher_number
//   FROM public.transaction
//   WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//   ORDER BY transaction_date DESC, transaction_id DESC
//   LIMIT 1
// `, [comp_id, financial_year_id, voucher_type_id]);

//     if (lastTxResult.rowCount > 0) {
//       const lastTx = lastTxResult.rows[0];
//       const lastDate = new Date(lastTx.transaction_date);
//       const currentDate = new Date(transaction_date);

//       if (currentDate < lastDate) {
//         throw new Error(`Transaction not allowed: back-date entries are blocked. 
// Last voucher: ${lastTx.voucher_number} dated ${lastDate.toISOString().split('T')[0]}`);
//       }
//     }

//     // 3. Ensure voucher number config exists
//     let vncResult = await client.query(`
//       SELECT * FROM public.voucher_number_config
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//     `, [comp_id, financial_year_id, voucher_type_id]);

//     if (vncResult.rowCount === 0) {
//       await client.query(`
//         INSERT INTO public.voucher_number_config(
//           comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number
//         ) VALUES ($1,$2,$3,'RCPT-','',1)
//       `, [comp_id, financial_year_id, voucher_type_id]);
//     }

//     // 4. Fetch voucher config for numbering
//     vncResult = await client.query(`
//       SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//       FROM public.voucher_number_config vnc
//       LEFT JOIN public.voucher_sequence vs
//         ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//       WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
//       LIMIT 1
//     `, [comp_id, financial_year_id, voucher_type_id]);

//     const { prefix, suffix, current_number } = vncResult.rows[0];
//     const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

//     // 5. Insert transaction
//     const txResult = await client.query(`
//       INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number,
//         transaction_date, narration, is_locked, created_by, created_at
//       ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
//       RETURNING transaction_id
//     `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

//     const transaction_id = txResult.rows[0].transaction_id;

//     // ---------------------------
//     // 6. Insert transaction_lines (ONLY)
//     // ---------------------------
//     // Note: we no longer update ledger_amount per line here.
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);
//     }

//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);
//     }

//     // ---------------------------
//     // 7. Recalculate ledger balances (derived from transaction_line + opening balance)
//     //    This keeps ledger_amount in sync but derived from transaction history.
//     // ---------------------------
//     // We'll update each affected ledger atomically inside the same transaction.
//     // Assumptions:
//     //  - `ledger` may have opening balance columns: ledger_opening_balance and ledger_opening_balance_drcr (1=DR,2=CR)
//     //  - balances are scoped to the financial_year (so we compute transactions for that FY)
//     //
//     // The update computes:
//     //   new_balance = opening_balance (signed) + SUM(dr - cr) within the financial year
//     //
//     for (const ledger_id of affectedLedgerIds) {
//       // compute signed opening balance (if these columns exist)
//       // then sum transaction_lines for this ledger_id where transaction.financial_year_id = current FY
//       // If the opening balance columns don't exist, the COALESCE will handle nulls.
//       const updateSql = `
//        WITH opening AS (
//   SELECT
//     COALESCE(ledger_opening_balance, 0) *
//     CASE 
//       WHEN ledger_opening_balance_drcr = 1 THEN 1 
//       WHEN ledger_opening_balance_drcr = 2 THEN -1 
//       ELSE 0 
//     END AS opening_balance
//   FROM public.ledger
//   WHERE ledger_id = $1
// ),
// tx_sum AS (
//   SELECT
//     COALESCE(SUM(
//       CASE 
//         WHEN tl.transaction_type = 1 THEN tl.transaction_amount
//         WHEN tl.transaction_type = 2 THEN -tl.transaction_amount
//         ELSE 0 
//       END
//     ), 0) AS tx_balance
//   FROM public.transaction_line tl
//   JOIN public.transaction t ON t.transaction_id = tl.transaction_id
//   WHERE tl.ledger_id = $1
//     AND t.financial_year_id = $2
// ),
// computed AS (
//   SELECT (COALESCE(o.opening_balance,0) + COALESCE(t.tx_balance,0)) AS new_balance
//   FROM opening o CROSS JOIN tx_sum t
// )
// UPDATE public.ledger l
// SET
//   ledger_amount = COALESCE(c.new_balance,0),
//   ledger_amount_drcr = CASE 
//                          WHEN COALESCE(c.new_balance,0) >= 0 THEN 1 
//                          ELSE 2 
//                        END,
//   updated_by = $3,
//   updated_at = NOW()
// FROM computed c
// WHERE l.ledger_id = $1;

//       `;
//       await client.query(updateSql, [ledger_id, financial_year_id, created_by]);
//     }

//     // 8. Update voucher_sequence
//     await client.query(`
//       INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//       VALUES ($1,$2,$3,$4)
//       ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//       DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
//     `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 9. Insert attachments (metadata)
//     if (attachments && attachments.length) {
//       for (const file of attachments) {
//         const attResult = await client.query(`
//           INSERT INTO public.attachment(reference_type, reference_id, file_name, file_path, file_type, file_uploaded_at, file_remarks)
//           VALUES ('transaction',$1,$2,$3,$4,NOW(),$5)
//           RETURNING attachment_id
//         `, [transaction_id, file.file_name, file.file_path, file.file_type, file.remarks]);

//         const attachment_id = attResult.rows[0].attachment_id;

//         await client.query(`
//           INSERT INTO public.attachment_reference(attachment_id, reference_type, reference_id)
//           VALUES ($1,'transaction',$2)
//         `, [attachment_id, transaction_id]);
//       }
//     }

//     await client.query('COMMIT');
//     res.json({ success: true, transaction_id });

//   } catch (err) {
//     await client.query('ROLLBACK');
//     console.error('Error creating receipt:', err);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };

// const createReceiptlist = async (req, res) => {
//   try {
//     const {
//       financial_year_id,
//       date_from,
//       date_to,
//       search,
//       limit = 25,
//       offset = 0,
//     } = req.query;

//     const result = await pool.query(
//       `
//       SELECT 
//          t.transaction_id,
//          t.voucher_number,
//          t.transaction_date,
//          t.narration AS transaction_narration,
//          vt.voucher_type_name,
//          l.ledger_name,
//          tl.transaction_line_id,
//          tl.transaction_type,
//          CASE WHEN tl.transaction_type = 1 THEN tl.transaction_amount ELSE NULL END AS debit_amount,
//          CASE WHEN tl.transaction_type = 2 THEN tl.transaction_amount ELSE NULL END AS credit_amount,
//          COALESCE(tl.attachment, t.transaction_attachment) AS attachment
//        FROM public.transaction t
//        JOIN public.transaction_line tl ON t.transaction_id = tl.transaction_id
//        JOIN public.ledger l ON l.ledger_id = tl.ledger_id
//        JOIN public.voucher_types vt ON vt.voucher_type_id = t.voucher_type_id
//        WHERE t.comp_id = 1
//          AND t.voucher_type_id = 1
//          AND ($1::int IS NULL OR t.financial_year_id = $1)
//          AND ($2::date IS NULL OR t.transaction_date >= $2::date)
//          AND ($3::date IS NULL OR t.transaction_date <= $3::date)
//          AND (
//               $4::text IS NULL OR
//               t.voucher_number::text ILIKE '%' || $4 || '%' OR
//               t.narration ILIKE '%' || $4 || '%' OR
//               l.ledger_name ILIKE '%' || $4 || '%'
//          )
//        ORDER BY t.transaction_date, t.transaction_id, tl.transaction_line_id
//        LIMIT $5 OFFSET $6
//       `,
//       [
//         financial_year_id || null,
//         date_from || null,
//         date_to || null,
//         search || null,
//         limit,
//         offset,
//       ]
//     );

//     res.json(result.rows);
//   } catch (err) {
//     console.error('Error in createReceiptlist:', err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// };
// const deleteReceiptEntry = async (req, res) => {
//   const { transaction_id, deleted_by } = req.body;

//   if (!transaction_id || !deleted_by) {
//     return res.status(400).json({ error: 'transaction_id and deleted_by are required' });
//   }

//   const client = await pool.connect();
//   try {
//     await client.query('BEGIN');

//     // Mark transaction as deleted
//     await client.query(`
//       UPDATE public.transaction
//       SET is_deleted = TRUE, updated_by = $2, updated_at = NOW()
//       WHERE transaction_id = $1
//     `, [transaction_id, deleted_by]);

//     // Mark transaction lines as deleted
//     await client.query(`
//       UPDATE public.transaction_line
//       SET is_deleted = TRUE
//       WHERE transaction_id = $1
//     `, [transaction_id]);

//     // Mark attachments and references as deleted
//     const attResult = await client.query(`
//       SELECT attachment_id FROM public.attachment_reference
//       WHERE reference_type='transaction' AND reference_id=$1
//     `, [transaction_id]);

//     const attachmentIds = attResult.rows.map(r => r.attachment_id);

//     if (attachmentIds.length > 0) {
//       await client.query(`
//         UPDATE public.attachment
//         SET is_deleted = TRUE
//         WHERE attachment_id = ANY($1::int[])
//       `, [attachmentIds]);

//       await client.query(`
//         UPDATE public.attachment_reference
//         SET is_deleted = TRUE
//         WHERE reference_type='transaction' AND reference_id=$1
//       `, [transaction_id]);
//     }

//     await client.query('COMMIT');
//     res.json({ success: true, transaction_id });

//   } catch (err) {
//     await client.query('ROLLBACK');
//     console.error('Error deleting receipt:', err);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };

//function for update-// Validate DR/CR lines
