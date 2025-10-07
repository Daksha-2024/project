// CREATE OR REPLACE FUNCTION create_receipt_entry(
//     p_comp_id INT,
//     p_financial_year_id INT,
//     p_voucher_type_name TEXT,
//     p_transaction_date DATE,
//     p_narration TEXT,
//     p_created_by INT,
//     p_dr_ledger_id INT,
//     p_dr_amount NUMERIC,
//     p_cr_ledger_id INT,
//     p_cr_amount NUMERIC,
//     p_attachments JSON DEFAULT NULL -- [{"file_name":"abc.pdf","file_path":"/files/abc.pdf","file_type":"pdf","remarks":"..."}]
// )
// RETURNS INT AS
// $$
// DECLARE
//     v_transaction_id INT;
//     v_voucher_type_id INT;
//     v_current_number INT;
//     v_prefix TEXT;
//     v_suffix TEXT;
//     v_voucher_number TEXT;
//     v_attachment_id INT;
//     v_file JSON;
// BEGIN
//     -- 1. Get Voucher Type ID
//     SELECT voucher_type_id
//     INTO v_voucher_type_id
//     FROM public.voucher_types
//     WHERE voucher_type_name = p_voucher_type_name
//     LIMIT 1;

//     IF v_voucher_type_id IS NULL THEN
//         RAISE EXCEPTION 'Voucher Type % not found', p_voucher_type_name;
//     END IF;

//     -- 2. Get voucher config and sequence
//     SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//     INTO v_prefix, v_suffix, v_current_number
//     FROM public.voucher_number_config vnc
//     LEFT JOIN public.voucher_sequence vs
//         ON vs.comp_id = p_comp_id
//         AND vs.financial_year_id = p_financial_year_id
//         AND vs.voucher_type_id = v_voucher_type_id
//     WHERE vnc.comp_id = p_comp_id
//       AND vnc.financial_year_id = p_financial_year_id
//       AND vnc.voucher_type_id = v_voucher_type_id
//     LIMIT 1;

//     IF v_current_number IS NULL THEN
//         RAISE EXCEPTION 'Voucher number config missing for this company/year/type';
//     END IF;

//     -- 3. Generate voucher number (handles optional prefix/suffix)
//     v_voucher_number := COALESCE(v_prefix, '') || LPAD(v_current_number::TEXT, 5, '0') || COALESCE(v_suffix, '');

//     -- 4. Insert transaction
//     INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number, 
//         transaction_date, narration, is_locked, created_by, created_at
//     )
//     VALUES (
//         p_financial_year_id, p_comp_id, v_voucher_type_id, v_voucher_number,
//         p_transaction_date, p_narration, FALSE, p_created_by, NOW()
//     )
//     RETURNING transaction_id INTO v_transaction_id;

//     -- 5. Insert Debit line
//     INSERT INTO public.transaction_line(
//         transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration
//     )
//     VALUES (
//         v_transaction_id, p_dr_ledger_id, p_dr_amount, 1, p_narration
//     );

//     -- 6. Insert Credit line
//     INSERT INTO public.transaction_line(
//         transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration
//     )
//     VALUES (
//         v_transaction_id, p_cr_ledger_id, p_cr_amount, 2, p_narration
//     );

//     -- 7. Update ledger balances
//     UPDATE public.ledger
//     SET ledger_amount = ledger_amount + CASE WHEN ledger_id = p_dr_ledger_id THEN p_dr_amount ELSE 0 END
//                      - CASE WHEN ledger_id = p_cr_ledger_id THEN p_cr_amount ELSE 0 END,
//         ledger_amount_drcr = CASE 
//             WHEN ledger_id = p_dr_ledger_id THEN 1
//             WHEN ledger_id = p_cr_ledger_id THEN 2
//             ELSE ledger_amount_drcr
//         END,
//         updated_by = p_created_by,
//         updated_at = NOW()
//     WHERE ledger_id IN (p_dr_ledger_id, p_cr_ledger_id);

//     -- 8. Update or insert voucher sequence
//     INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//     VALUES (p_comp_id, p_financial_year_id, v_voucher_type_id, v_current_number + 1)
//     ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//     DO UPDATE SET current_number = public.voucher_sequence.current_number + 1;

//     -- 9. Insert attachments if provided
//     IF p_attachments IS NOT NULL THEN
//         FOREACH v_file IN ARRAY json_array_elements(p_attachments)
//         LOOP
//             INSERT INTO public.attachment(
//                 reference_type, reference_id, file_name, file_path, file_type, file_uploaded_at, file_remarks
//             )
//             VALUES (
//                 'transaction', v_transaction_id,
//                 v_file->>'file_name',
//                 v_file->>'file_path',
//                 v_file->>'file_type',
//                 NOW(),
//                 v_file->>'remarks'
//             )
//             RETURNING attachment_id INTO v_attachment_id;

//             INSERT INTO public.attachment_reference(
//                 attachment_id, reference_type, reference_id
//             )
//             VALUES (v_attachment_id, 'transaction', v_transaction_id);
//         END LOOP;
//     END IF;

//     RETURN v_transaction_id;
// END;
// $$
// LANGUAGE plpgsql;


// CREATE OR REPLACE FUNCTION edit_receipt_entry(
//     p_transaction_id INT,
//     p_transaction_date DATE,
//     p_narration TEXT,
//     p_created_by INT,
//     p_dr_ledger_id INT,
//     p_dr_amount NUMERIC,
//     p_cr_ledger_id INT,
//     p_cr_amount NUMERIC,
//     p_attachments JSON DEFAULT NULL -- [{"file_name":"abc.pdf","file_path":"/files/abc.pdf","file_type":"pdf","remarks":"..."}]
// )
// RETURNS VOID AS
// $$
// DECLARE
//     v_old_dr_ledger_id INT;
//     v_old_dr_amount NUMERIC;
//     v_old_cr_ledger_id INT;
//     v_old_cr_amount NUMERIC;
//     v_attachment_id INT;
//     v_file JSON;
// BEGIN
//     -- 1. Fetch existing transaction lines
//     SELECT 
//         MAX(CASE WHEN transaction_type = 1 THEN ledger_id END),
//         MAX(CASE WHEN transaction_type = 1 THEN transaction_amount END),
//         MAX(CASE WHEN transaction_type = 2 THEN ledger_id END),
//         MAX(CASE WHEN transaction_type = 2 THEN transaction_amount END)
//     INTO v_old_dr_ledger_id, v_old_dr_amount, v_old_cr_ledger_id, v_old_cr_amount
//     FROM public.transaction_line
//     WHERE transaction_id = p_transaction_id;

//     -- 2. Update transaction table
//     UPDATE public.transaction
//     SET transaction_date = p_transaction_date,
//         narration = p_narration,
//         updated_by = p_created_by,
//         updated_at = NOW()
//     WHERE transaction_id = p_transaction_id;

//     -- 3. Update transaction lines
//     UPDATE public.transaction_line
//     SET ledger_id = p_dr_ledger_id,
//         transaction_amount = p_dr_amount,
//         transaction_narration = p_narration
//     WHERE transaction_id = p_transaction_id AND transaction_type = 1;

//     UPDATE public.transaction_line
//     SET ledger_id = p_cr_ledger_id,
//         transaction_amount = p_cr_amount,
//         transaction_narration = p_narration
//     WHERE transaction_id = p_transaction_id AND transaction_type = 2;

//     -- 4. Adjust old ledger balances first (reverse previous amounts)
//     UPDATE public.ledger
//     SET ledger_amount = ledger_amount - CASE WHEN ledger_id = v_old_dr_ledger_id THEN v_old_dr_amount ELSE 0 END
//                      + CASE WHEN ledger_id = v_old_cr_ledger_id THEN v_old_cr_amount ELSE 0 END
//     WHERE ledger_id IN (v_old_dr_ledger_id, v_old_cr_ledger_id);

//     -- 5. Apply new ledger balances
//     UPDATE public.ledger
//     SET ledger_amount = ledger_amount + CASE WHEN ledger_id = p_dr_ledger_id THEN p_dr_amount ELSE 0 END
//                      - CASE WHEN ledger_id = p_cr_ledger_id THEN p_cr_amount ELSE 0 END,
//         ledger_amount_drcr = CASE
//             WHEN ledger_id = p_dr_ledger_id THEN 1
//             WHEN ledger_id = p_cr_ledger_id THEN 2
//             ELSE ledger_amount_drcr
//         END,
//         updated_by = p_created_by,
//         updated_at = NOW()
//     WHERE ledger_id IN (p_dr_ledger_id, p_cr_ledger_id);

//     -- 6. Handle attachments
//     -- Optional: Remove old attachments if needed
//     DELETE FROM public.attachment
//     WHERE reference_type = 'transaction' AND reference_id = p_transaction_id;

//     DELETE FROM public.attachment_reference
//     WHERE reference_type = 'transaction' AND reference_id = p_transaction_id;

//     -- Insert new attachments if provided
//     IF p_attachments IS NOT NULL THEN
//         FOREACH v_file IN ARRAY json_array_elements(p_attachments)
//         LOOP
//             INSERT INTO public.attachment(
//                 reference_type, reference_id, file_name, file_path, file_type, file_uploaded_at, file_remarks
//             )
//             VALUES (
//                 'transaction', p_transaction_id,
//                 v_file->>'file_name',
//                 v_file->>'file_path',
//                 v_file->>'file_type',
//                 NOW(),
//                 v_file->>'remarks'
//             )
//             RETURNING attachment_id INTO v_attachment_id;

//             INSERT INTO public.attachment_reference(
//                 attachment_id, reference_type, reference_id
//             )
//             VALUES (v_attachment_id, 'transaction', p_transaction_id);
//         END LOOP;
//     END IF;

// END;
// $$
// LANGUAGE plpgsql;
// const editReceiptEntry = async (req, res) => {
//   const {
//     transaction_id,
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines, // [{ ledger_id, amount }]
//     cr_lines, // [{ ledger_id, amount }]
//     attachments // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//   const client = await pool.connect();

//   try {
//     await client.query('BEGIN');

//     // 1. Fetch existing lines for ledger balance reversal
//     const oldLines = await client.query(`
//       SELECT ledger_id, transaction_amount, transaction_type
//       FROM public.transaction_line
//       WHERE transaction_id = $1
//     `, [transaction_id]);

//     for (const line of oldLines.rows) {
//       const amt = line.transaction_amount;
//       if (line.transaction_type === 1) {
//         await client.query(`
//           UPDATE public.ledger
//           SET ledger_amount = ledger_amount - $1,
//               updated_at = NOW(),
//               updated_by = $2
//           WHERE ledger_id = $3
//         `, [amt, created_by, line.ledger_id]);
//       } else {
//         await client.query(`
//           UPDATE public.ledger
//           SET ledger_amount = ledger_amount + $1,
//               updated_at = NOW(),
//               updated_by = $2
//           WHERE ledger_id = $3
//         `, [amt, created_by, line.ledger_id]);
//       }
//     }

//     // 2. Update transaction
//     await client.query(`
//       UPDATE public.transaction
//       SET transaction_date = $1, narration = $2, updated_by = $3, updated_at = NOW()
//       WHERE transaction_id = $4
//     `, [transaction_date, narration, created_by, transaction_id]);

//     // 3. Delete old transaction lines
//     await client.query('DELETE FROM public.transaction_line WHERE transaction_id = $1', [transaction_id]);

//     // 4. Insert new transaction lines and update ledger balances
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount + $1,
//             ledger_amount_drcr = 1,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount - $1,
//             ledger_amount_drcr = 2,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 5. Remove old attachments
//     await client.query('DELETE FROM public.attachment WHERE reference_type = \'transaction\' AND reference_id = $1', [transaction_id]);
//     await client.query('DELETE FROM public.attachment_reference WHERE reference_type = \'transaction\' AND reference_id = $1', [transaction_id]);

//     // 6. Insert new attachments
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
//     res.json({ success: true });

//   } catch (err) {
//     await client.query('ROLLBACK');
//     console.error('Error editing receipt:', err);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };

// const createReceiptEntry = async (req, res) => {
//   const {
//     comp_id,
//     financial_year_id,
//     voucher_type_name,
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines, // [{ ledger_id, amount }]
//     cr_lines, // [{ ledger_id, amount }]
//     attachments // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//   const client = await pool.connect();

//   try {
//     await client.query('BEGIN');

//     // 1. Get voucher_type_id
//     const vtResult = await client.query(
//       'SELECT voucher_type_id FROM public.voucher_types WHERE voucher_type_name=$1 LIMIT 1',
//       [voucher_type_name]
//     );
//     if (vtResult.rowCount === 0) throw new Error('Voucher type not found');
//     const voucher_type_id = vtResult.rows[0].voucher_type_id;

//     // 2. Get voucher config and sequence
//     const seqResult = await client.query(`
//       SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//       FROM public.voucher_number_config vnc
//       LEFT JOIN public.voucher_sequence vs
//         ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//       WHERE vnc.comp_id = $1 AND vnc.financial_year_id = $2 AND vnc.voucher_type_id = $3
//       LIMIT 1
//     `, [comp_id, financial_year_id, voucher_type_id]);

//     if (seqResult.rowCount === 0) throw new Error('Voucher number config missing');

//     const { prefix, suffix, current_number } = seqResult.rows[0];
//     const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

//     // 3. Insert transaction
//     const txResult = await client.query(`
//       INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number,
//         transaction_date, narration, is_locked, created_by, created_at
//       ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
//       RETURNING transaction_id
//     `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

//     const transaction_id = txResult.rows[0].transaction_id;

//     // 4. Insert transaction lines
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       // Update ledger balance
//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount + $1,
//             ledger_amount_drcr = 1,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount - $1,
//             ledger_amount_drcr = 2,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 5. Update voucher_sequence
//     await client.query(`
//       INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//       VALUES ($1,$2,$3,$4)
//       ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//       DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
//     `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 6. Insert attachments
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

// const createReceiptEntry = async (req, res) => {
//   const {
//     comp_id,
//     financial_year_id,
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines, // [{ ledger_id, amount }]
//     cr_lines, // [{ ledger_id, amount }]
//     attachments // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//   const client = await pool.connect();

//   try {
//     await client.query('BEGIN');

//     // 1. Set voucher_type_id fixed for RECEIPT
//     const voucher_type_id = 1; // RECEIPT

//     // 2. Get voucher config and sequence
//     const seqResult = await client.query(`
//       SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//       FROM public.voucher_number_config vnc
//       LEFT JOIN public.voucher_sequence vs
//         ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//       WHERE vnc.comp_id = $1 AND vnc.financial_year_id = $2 AND vnc.voucher_type_id = $3
//       LIMIT 1
//     `, [comp_id, financial_year_id, voucher_type_id]);

//     if (seqResult.rowCount === 0) throw new Error('Voucher number config missing for RECEIPT');

//     const { prefix, suffix, current_number } = seqResult.rows[0];
//     const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

//     // 3. Insert transaction
//     const txResult = await client.query(`
//       INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number,
//         transaction_date, narration, is_locked, created_by, created_at
//       ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
//       RETURNING transaction_id
//     `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

//     const transaction_id = txResult.rows[0].transaction_id;

//     // 4. Insert transaction lines
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount + $1,
//             ledger_amount_drcr = 1,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount - $1,
//             ledger_amount_drcr = 2,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 5. Update voucher_sequence
//     await client.query(`
//       INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//       VALUES ($1,$2,$3,$4)
//       ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//       DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
//     `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 6. Insert attachments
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


// const createReceiptEntry = async (req, res) => {
//   let {
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines, // [{ ledger_id, amount }]
//     cr_lines, // [{ ledger_id, amount }]
//     attachments // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//   const client = await pool.connect();

//   try {
//     await client.query('BEGIN');

//     // 1. Hardcode voucher_type_id and comp_id
//     const voucher_type_id = 1; // RECEIPT
//     const comp_id = 1;

//     // 2. Determine or create financial_year_id based on transaction_date
//     let fyResult = await client.query(`
//   SELECT financial_year_id FROM public.financial_year
//   WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
//   LIMIT 1
// `, [comp_id, transaction_date]);

//     let financial_year_id;
//     if (fyResult.rowCount === 0) {
//       // create new FY if missing
//       const txDate = new Date(transaction_date);
//       const fyStart = `${txDate.getFullYear()}-04-01`;
//       const fyEnd = `${txDate.getFullYear() + 1}-03-31`;
//       const year_label = `${txDate.getFullYear()}-${txDate.getFullYear() + 1}`;

//       const insertFy = await client.query(`
//     INSERT INTO public.financial_year(
//       comp_id, start_date, end_date, year_label, is_active, is_locked, created_at, updated_at
//     ) VALUES ($1,$2,$3,$4,TRUE,FALSE,NOW(),NOW())
//     RETURNING financial_year_id
//   `, [comp_id, fyStart, fyEnd, year_label]);

//       financial_year_id = insertFy.rows[0].financial_year_id;
//     } else {
//       financial_year_id = fyResult.rows[0].financial_year_id;
//     }

//     //  SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//     //       FROM public.voucher_number_config vnc
//     //       LEFT JOIN public.voucher_sequence vs
//     //         ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//     //       WHERE vnc.comp_id = $1 AND vnc.financial_year_id = $2 AND vnc.voucher_type_id = $3
//     //       LIMIT 1

//     // 3. Get voucher config and sequence
//     //     const seqResult = await client.query(`
//     //       SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//     // FROM public.voucher_number_config vnc
//     // LEFT JOIN public.voucher_sequence vs
//     //   ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//     // WHERE vnc.comp_id = $1 AND vnc.financial_year_id = $2 AND vnc.voucher_type_id = $3
//     // LIMIT 1


//     //     `, [comp_id, financial_year_id, voucher_type_id]);

//     //     if (seqResult.rowCount === 0) throw new Error('Voucher number config missing for RECEIPT');

//     //     const { prefix, suffix, current_number } = seqResult.rows[0];
//     //     const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;
//     // 1. Ensure voucher number config exists first
//     let vncResult = await client.query(`
//   SELECT * FROM public.voucher_number_config
//   WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
// `, [comp_id, financial_year_id, voucher_type_id]);

//     if (vncResult.rowCount === 0) {
//       await client.query(`
//     INSERT INTO public.voucher_number_config(
//       comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number
//     ) VALUES ($1,$2,$3,'RCPT-','',1)
//   `, [comp_id, financial_year_id, voucher_type_id]);
//     }

//     // 2. Fetch voucher number config again to use for numbering
//     vncResult = await client.query(`
//   SELECT vnc.prefix, vnc.suffix, COALESCE(vs.current_number, vnc.start_number) AS current_number
//   FROM public.voucher_number_config vnc
//   LEFT JOIN public.voucher_sequence vs
//     ON vs.comp_id = $1 AND vs.financial_year_id = $2 AND vs.voucher_type_id = $3
//   WHERE vnc.comp_id=$1 AND vnc.financial_year_id=$2 AND vnc.voucher_type_id=$3
//   LIMIT 1
// `, [comp_id, financial_year_id, voucher_type_id]);

//     const { prefix, suffix, current_number } = vncResult.rows[0];
//     const voucher_number = `${prefix || ''}${String(current_number).padStart(5, '0')}${suffix || ''}`;

//     // 3. Insert/update voucher_sequence
//     await client.query(`
//   INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//   VALUES ($1,$2,$3,$4)
//   ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//   DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
// `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 4. Insert transaction
//     const txResult = await client.query(`
//       INSERT INTO public.transaction(
//         financial_year_id, comp_id, voucher_type_id, voucher_number,
//         transaction_date, narration, is_locked, created_by, created_at
//       ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,$7,NOW())
//       RETURNING transaction_id
//     `, [financial_year_id, comp_id, voucher_type_id, voucher_number, transaction_date, narration, created_by]);

//     const transaction_id = txResult.rows[0].transaction_id;

//     // 5. Insert DR lines
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount + $1,
//             ledger_amount_drcr = 1,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 6. Insert CR lines
//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount - $1,
//             ledger_amount_drcr = 2,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 7. Update voucher_sequence
//     await client.query(`
//       INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//       VALUES ($1,$2,$3,$4)
//       ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//       DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
//     `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 8. Insert attachments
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

// const createReceiptEntry = async (req, res) => {
//   let {
//     transaction_date,
//     narration,
//     created_by,
//     dr_lines, // [{ ledger_id, amount }]
//     cr_lines, // [{ ledger_id, amount }]
//     attachments // [{ file_name, file_path, file_type, remarks }]
//   } = req.body;

//     // ------------------- ADD VALIDATION HERE -------------------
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
// const totalDr = dr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);
// const totalCr = cr_lines.reduce((sum, l) => sum + Number(l.amount || 0), 0);

// if (totalDr !== totalCr) {
//   return res.status(400).json({ error: 'Debit and Credit totals must match' });
// }

// for (const line of [...dr_lines, ...cr_lines]) {
//   if (line.amount <= 0) {
//     return res.status(400).json({ error: 'Transaction amounts must be positive' });
//   }
// }

// const drLedgerIds = dr_lines.map(l => l.ledger_id);
// const crLedgerIds = cr_lines.map(l => l.ledger_id);
// if (new Set(drLedgerIds).size !== drLedgerIds.length ||
//     new Set(crLedgerIds).size !== crLedgerIds.length) {
//   return res.status(400).json({ error: 'Duplicate ledgers in DR/CR lines not allowed' });
// }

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
//       // Create new FY if missing
//       const txDate = new Date(transaction_date);
//       const fyStart = `${txDate.getFullYear()}-04-01`;
//       const fyEnd = `${txDate.getFullYear() + 1}-03-31`;
//       const year_label = `${txDate.getFullYear()}-${txDate.getFullYear() + 1}`;

//       const insertFy = await client.query(`
//         INSERT INTO public.financial_year(
//           comp_id, start_date, end_date, year_label, is_active, is_locked, created_at, updated_at
//         ) VALUES ($1,$2,$3,$4,TRUE,FALSE,NOW(),NOW())
//         RETURNING financial_year_id
//       `, [comp_id, fyStart, fyEnd, year_label]);

//       financial_year_id = insertFy.rows[0].financial_year_id;
//     } else {
//       financial_year_id = fyResult.rows[0].financial_year_id;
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

//     // 6. Insert DR lines
//     for (const line of dr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,1,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount + $1,
//             ledger_amount_drcr = 1,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 7. Insert CR lines
//     for (const line of cr_lines) {
//       await client.query(`
//         INSERT INTO public.transaction_line(transaction_id, ledger_id, transaction_amount, transaction_type, transaction_narration)
//         VALUES ($1,$2,$3,2,$4)
//       `, [transaction_id, line.ledger_id, line.amount, narration]);

//       await client.query(`
//         UPDATE public.ledger
//         SET ledger_amount = ledger_amount - $1,
//             ledger_amount_drcr = 2,
//             updated_by = $2,
//             updated_at = NOW()
//         WHERE ledger_id = $3
//       `, [line.amount, created_by, line.ledger_id]);
//     }

//     // 8. Update voucher_sequence
//     await client.query(`
//       INSERT INTO public.voucher_sequence(comp_id, financial_year_id, voucher_type_id, current_number)
//       VALUES ($1,$2,$3,$4)
//       ON CONFLICT (comp_id, financial_year_id, voucher_type_id)
//       DO UPDATE SET current_number = public.voucher_sequence.current_number + 1
//     `, [comp_id, financial_year_id, voucher_type_id, current_number + 1]);

//     // 9. Insert attachments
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
