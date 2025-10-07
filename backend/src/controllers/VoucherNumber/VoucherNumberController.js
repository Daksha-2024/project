const pool = require('../../config/db');

// ----------------- CREATE OR FETCH NEXT VOUCHER NUMBER -----------------
// const createVoucherNumber = async (req, res) => {
//   const client = await pool.connect();
//   try {
//     const {
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       transaction_date,
//       user_id
//     } = req.body;

//     // 1️⃣ Fetch config
//     const configQuery = `
//       SELECT config_id, prefix, suffix, start_number, period_type
//       FROM voucher_number_config
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//       LIMIT 1
//     `;
//     const configResult = await client.query(configQuery, [
//       comp_id,
//       financial_year_id,
//       voucher_type_id
//     ]);

//     // if (configResult.rowCount === 0) {
//     //   return res.status(400).json({ error: 'Voucher config not found' });
//     // }
// if (configResult.rowCount === 0) {
//   console.warn('Voucher config not found. Creating default...');

//   const defaultConfig = {
//     prefix: 'VCH-',
//     suffix: '',
//     start_number: 1,
//     period_type: 'continuous'
//   };

//   const insertQuery = `
//     INSERT INTO voucher_number_config
//       (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type)
//     VALUES ($1,$2,$3,$4,$5,$6,$7)
//     RETURNING config_id, prefix, suffix, start_number, period_type
//   `;

//   const params = [
//     comp_id,
//     financial_year_id,
//     voucher_type_id,
//     defaultConfig.prefix,
//     defaultConfig.suffix,
//     defaultConfig.start_number,
//     defaultConfig.period_type
//   ];

//   // ✅ Execute the insert
//   const insertResult = await client.query(insertQuery, params);

//   // use the newly inserted config
//   configResult.rows[0] = insertResult.rows[0];
// }


//     const { config_id, prefix, suffix, start_number, period_type } = configResult.rows[0];

//     const txDate = new Date(transaction_date);
//     let periodValue, dateFrom, dateTo, rangeId = null;

//     // 2️⃣ Derive period_value + date_from/date_to
//     if (period_type === 'monthly') {
//       const month = txDate.getMonth();
//       const year = txDate.getFullYear();
//       periodValue = `${year}-${String(month + 1).padStart(2, '0')}`;
//       dateFrom = new Date(year, month, 1);
//       dateTo = new Date(year, month + 1, 0);
//     } else if (period_type === 'quarterly') {
//       const year = txDate.getFullYear();
//       const quarter = Math.floor(txDate.getMonth() / 3);
//       const startMonth = quarter * 3;
//       periodValue = `${year}-Q${quarter + 1}`;
//       dateFrom = new Date(year, startMonth, 1);
//       dateTo = new Date(year, startMonth + 3, 0);
//     } else if (period_type === 'yearly') {
//       const year = txDate.getFullYear();
//       periodValue = year.toString();
//       dateFrom = new Date(year, 0, 1);
//       dateTo = new Date(year, 11, 31);
//     } else if (period_type === 'custom') {
//       // Get existing ranges
//       const rangeQuery = `
//         SELECT range_id, date_from, date_to
//         FROM voucher_number_custom_range
//         WHERE config_id=$1
//         ORDER BY date_from
//       `;
//       const rangeResult = await client.query(rangeQuery, [config_id]);

//       // Try to find matching range
//       let range = rangeResult.rows.find(r => {
//         const from = new Date(r.date_from);
//         const to = new Date(r.date_to);
//         return txDate >= from && txDate <= to;
//       });

//       // If no range matches, create a new range dynamically
//       if (!range) {
//         // You can define your custom logic for new range, e.g., 1-month range
//         const newFrom = new Date(txDate.getFullYear(), txDate.getMonth(), 1);
//         const newTo = new Date(txDate.getFullYear(), txDate.getMonth() + 1, 0);

//         const insertRangeQuery = `
//           INSERT INTO voucher_number_custom_range
//             (config_id, date_from, date_to, created_at)
//           VALUES ($1,$2,$3,NOW())
//           RETURNING range_id, date_from, date_to
//         `;
//         const insertResult = await client.query(insertRangeQuery, [config_id, newFrom, newTo]);
//         range = insertResult.rows[0];
//       }

//       rangeId = range.range_id;
//       dateFrom = new Date(range.date_from);
//       dateTo = new Date(range.date_to);

//       periodValue = `${dateFrom.toISOString().split('T')[0]}_${dateTo.toISOString().split('T')[0]}`;
//     } else {
//       // Continuous sequence
//       periodValue = 'continuous';
//       dateFrom = null;
//       dateTo = null;
//     }

//     // 3️⃣ Check if sequence exists
//     let seqQuery = `
//       SELECT current_number 
//       FROM voucher_sequence
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//         AND period_type=$4 AND period_value=$5
//         AND COALESCE(range_id, 0) = $6
//         ${user_id ? 'AND user_id=$7' : ''}
//       LIMIT 1
//     `;
//     const seqParams = [comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0];
//     if (user_id) seqParams.push(user_id);

//     const seqResult = await client.query(seqQuery, seqParams);

//     let nextNumber;
//     if (seqResult.rowCount > 0) {
//       // Update existing
//       nextNumber = seqResult.rows[0].current_number + 1;
//       await client.query(
//         `UPDATE voucher_sequence
//          SET current_number=$1, date_from=$2, date_to=$3, updated_at=NOW()
//          WHERE comp_id=$4 AND financial_year_id=$5 AND voucher_type_id=$6
//            AND period_type=$7 AND period_value=$8 AND COALESCE(range_id, 0) = $9
//            ${user_id ? 'AND user_id=$10' : ''}`,
//         user_id
//           ? [nextNumber, dateFrom, dateTo, comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0, user_id]
//           : [nextNumber, dateFrom, dateTo, comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0]
//       );
//     } else {
//       // Insert new sequence
//       nextNumber = start_number;
//       await client.query(
//         `INSERT INTO voucher_sequence
//           (comp_id, financial_year_id, voucher_type_id, period_type, period_value,
//            user_id, current_number, date_from, date_to, range_id, created_at)
//          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())`,
//         [comp_id, financial_year_id, voucher_type_id, period_type, periodValue, user_id || null, nextNumber, dateFrom, dateTo, rangeId]
//       );
//     }

//     // 4️⃣ Build final voucher number
//     const voucherNumber = `${prefix || ''}${String(nextNumber).padStart(4, '0')}${suffix || ''}`;

//     res.json({
//       voucher_number: voucherNumber,
//       current_number: nextNumber,
//       period_type,
//       period_value: periodValue,
//       date_from: dateFrom ? dateFrom.toISOString().split('T')[0] : null,
//       date_to: dateTo ? dateTo.toISOString().split('T')[0] : null,
//       range_id: rangeId
//     });

//   } catch (err) {
//     console.error('Error creating voucher number:', err);
//     res.status(500).json({ error: 'Internal Server Error' });
//   } finally {
//     client.release();
//   }
// };
// const createVoucherNumber = async (req, res) => {
//   const client = await pool.connect();
//   try {
//     const {
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       transaction_date,
//       user_id
//     } = req.body;

//     // 1️⃣ Fetch voucher config
//     let configQuery = `
//       SELECT config_id, prefix, suffix, start_number, period_type
//       FROM voucher_number_config
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//       LIMIT 1
//     `;
//     let configResult = await client.query(configQuery, [
//       comp_id,
//       financial_year_id,
//       voucher_type_id
//     ]);

//     // If config doesn't exist, create default
//     if (configResult.rowCount === 0) {
//       console.warn('Voucher config not found. Creating default...');
//       const defaultConfig = {
//         prefix: 'VCH-',
//         suffix: '',
//         start_number: 1,
//         period_type: 'continuous'
//       };

//       const insertQuery = `
//         INSERT INTO voucher_number_config
//           (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type)
//         VALUES ($1,$2,$3,$4,$5,$6,$7)
//         RETURNING config_id, prefix, suffix, start_number, period_type
//       `;
//       const params = [
//         comp_id,
//         financial_year_id,
//         voucher_type_id,
//         defaultConfig.prefix,
//         defaultConfig.suffix,
//         defaultConfig.start_number,
//         defaultConfig.period_type
//       ];

//       const insertResult = await client.query(insertQuery, params);
//       configResult.rows[0] = insertResult.rows[0];
//     }

//     const { config_id, prefix, suffix, start_number, period_type } = configResult.rows[0];

//     const txDate = new Date(transaction_date);
//     let periodValue, rangeId = null;

//     // 2️⃣ Determine period value based on config
//     if (period_type === 'monthly') {
//       const month = txDate.getMonth();
//       const year = txDate.getFullYear();
//       periodValue = `${year}-${String(month + 1).padStart(2, '0')}`;
//     } else if (period_type === 'quarterly') {
//       const year = txDate.getFullYear();
//       const quarter = Math.floor(txDate.getMonth() / 3) + 1;
//       periodValue = `${year}-Q${quarter}`;
//     } else if (period_type === 'yearly') {
//       periodValue = txDate.getFullYear().toString();
//     } else if (period_type === 'custom') {
//       // Fetch custom ranges
//       const rangeQuery = `
//         SELECT range_id, date_from, date_to
//         FROM voucher_number_custom_range
//         WHERE config_id=$1
//         ORDER BY date_from
//       `;
//       const rangeResult = await client.query(rangeQuery, [config_id]);

//       let range = rangeResult.rows.find(r => {
//         const from = new Date(r.date_from);
//         const to = new Date(r.date_to);
//         return txDate >= from && txDate <= to;
//       });

//       // If no matching range, create new one (1 month range by default)
//       if (!range) {
//         const newFrom = new Date(txDate.getFullYear(), txDate.getMonth(), 1);
//         const newTo = new Date(txDate.getFullYear(), txDate.getMonth() + 1, 0);

//         const insertRangeQuery = `
//           INSERT INTO voucher_number_custom_range
//             (config_id, date_from, date_to, created_at)
//           VALUES ($1,$2,$3,NOW())
//           RETURNING range_id, date_from, date_to
//         `;
//         const insertRangeResult = await client.query(insertRangeQuery, [config_id, newFrom, newTo]);
//         range = insertRangeResult.rows[0];
//       }

//       rangeId = range.range_id;
//       periodValue = `${new Date(range.date_from).toISOString().split('T')[0]}_${new Date(range.date_to).toISOString().split('T')[0]}`;
//     } else {
//       // Continuous sequence
//       periodValue = 'continuous';
//     }

//     // 3️⃣ Check if sequence exists
//     let seqQuery = `
//       SELECT current_number
//       FROM voucher_sequence
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//         AND period_type=$4 AND period_value=$5
//         AND COALESCE(range_id, 0) = $6
//         ${user_id ? 'AND user_id=$7' : ''}
//       LIMIT 1
//     `;
//     const seqParams = [comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0];
//     if (user_id) seqParams.push(user_id);

//     const seqResult = await client.query(seqQuery, seqParams);

//     let nextNumber;
//     if (seqResult.rowCount > 0) {
//       // Update existing sequence
//       nextNumber = seqResult.rows[0].current_number + 1;
//       await client.query(
//         `UPDATE voucher_sequence
//          SET current_number=$1, updated_at=NOW()
//          WHERE comp_id=$2 AND financial_year_id=$3 AND voucher_type_id=$4
//            AND period_type=$5 AND period_value=$6 AND COALESCE(range_id, 0)=$7
//            ${user_id ? 'AND user_id=$8' : ''}`,
//         user_id
//           ? [nextNumber, comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0, user_id]
//           : [nextNumber, comp_id, financial_year_id, voucher_type_id, period_type, periodValue, rangeId || 0]
//       );
//     } else {
//       // Insert new sequence
//       nextNumber = start_number;
//       await client.query(
//         `INSERT INTO voucher_sequence
//           (comp_id, financial_year_id, voucher_type_id, period_type, period_value, user_id, current_number, range_id, created_at)
//          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
//         [comp_id, financial_year_id, voucher_type_id, period_type, periodValue, user_id || null, nextNumber, rangeId]
//       );
//     }

//     // 4️⃣ Build final voucher number
//     const voucherNumber = `${prefix || ''}${String(nextNumber).padStart(4, '0')}${suffix || ''}`;

//     res.json({
//       voucher_number: voucherNumber,
//       current_number: nextNumber,
//       period_type,
//       period_value: periodValue,
//       range_id: rangeId
//     });

//   } catch (err) {
//     console.error('Error creating voucher number:', err);
//     res.status(500).json({ error: 'Internal Server Error' });
//   } finally {
//     client.release();
//   }
// };

// // ----------------- LIST VOUCHER NUMBERS -----------------
// const getVoucherNumberList = async (req, res) => {
//   try {
//     const { comp_id, financial_year_id, voucher_type_id } = req.query;

//     let query = `
//       SELECT 
//         vs.*, 
//         vt.voucher_type_name,
//         vrc.date_from AS range_date_from,
//         vrc.date_to AS range_date_to,
//         vnc.prefix,
//         vnc.suffix,
//         vnc.start_number,
//         vnc.period_type
//       FROM voucher_sequence vs
//       JOIN voucher_types vt ON vs.voucher_type_id = vt.voucher_type_id
//       LEFT JOIN voucher_number_custom_range vrc ON vs.range_id = vrc.range_id
//       LEFT JOIN voucher_number_config vnc 
//         ON vnc.comp_id = vs.comp_id 
//         AND vnc.financial_year_id = vs.financial_year_id 
//         AND vnc.voucher_type_id = vs.voucher_type_id
//       WHERE 1=1
//     `;
//     const params = [];

//     if (comp_id) {
//       params.push(comp_id);
//       query += ` AND vs.comp_id=$${params.length}`;
//     }
//     if (financial_year_id) {
//       params.push(financial_year_id);
//       query += ` AND vs.financial_year_id=$${params.length}`;
//     }
//     if (voucher_type_id) {
//       params.push(voucher_type_id);
//       query += ` AND vs.voucher_type_id=$${params.length}`;
//     }

//     query += ` ORDER BY vs.voucher_type_id, vs.period_value`;

//     const result = await pool.query(query, params);

//     const formattedRows = result.rows.map(row => ({
//       ...row,
//       date_from: row.date_from ? row.date_from.toISOString().split('T')[0] : null,
//       date_to: row.date_to ? row.date_to.toISOString().split('T')[0] : null,
//       range_date_from: row.range_date_from ? row.range_date_from.toISOString().split('T')[0] : null,
//       range_date_to: row.range_date_to ? row.range_date_to.toISOString().split('T')[0] : null,
//       voucher_number_preview:
//         `${row.prefix || ''}${row.current_number || row.start_number || 1}${row.suffix || ''}`
//     }));

//     res.json(formattedRows);
//   } catch (err) {
//     console.error('Error fetching voucher numbers:', err);
//     res.status(500).json({ error: 'Internal Server Error' });
//   }
// };
// const createVoucherNumber = async (req, res) => {
//   const client = await pool.connect();
//   try {
//     const {
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       transaction_date,
//       user_id
//     } = req.body;

//     // 1️⃣ Fetch config (user-specific first, then company default)
//     const configQuery = `
//       SELECT config_id, prefix, suffix, start_number, period_type, period_value, date_from, date_to
//       FROM voucher_number_config
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//         AND (user_id=$4 OR user_id IS NULL)
//       ORDER BY user_id NULLS LAST
//       LIMIT 1
//     `;
//     let configResult = await client.query(configQuery, [
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       user_id
//     ]);

//     // If config doesn’t exist, create default
//     if (configResult.rowCount === 0) {
//       const insertConfigQuery = `
//         INSERT INTO voucher_number_config
//           (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type, created_by)
//         VALUES ($1,$2,$3,'VCH-','',1,'continuous',$4)
//         RETURNING config_id, prefix, suffix, start_number, period_type
//       `;
//       const insertConfigResult = await client.query(insertConfigQuery, [
//         comp_id,
//         financial_year_id,
//         voucher_type_id,
//         user_id
//       ]);
//       configResult = insertConfigResult;
//     }

//     const { config_id, prefix, suffix, start_number, period_type } = configResult.rows[0];
//     const txDate = new Date(transaction_date);
//     let periodValue, dateFrom, dateTo;

//     // 2️⃣ Determine period value and date range
//     const year = txDate.getFullYear();
//     const month = txDate.getMonth();
//     switch (period_type) {
//       case 'yearly':
//         periodValue = `${year}`;
//         dateFrom = new Date(year, 0, 1);
//         dateTo = new Date(year, 11, 31);
//         break;

//       case 'monthly':
//         periodValue = `${year}-${String(month + 1).padStart(2, '0')}`;
//         dateFrom = new Date(year, month, 1);
//         dateTo = new Date(year, month + 1, 0);
//         break;

//       case 'quarterly': {
//         const quarter = Math.floor(month / 3) + 1;
//         periodValue = `${year}-Q${quarter}`;
//         dateFrom = new Date(year, (quarter - 1) * 3, 1);
//         dateTo = new Date(year, quarter * 3, 0);
//         break;
//       }

//       case 'custom': {
//         // Find custom config matching transaction_date
//         const customQuery = `
//           SELECT config_id, date_from, date_to, period_value
//           FROM voucher_number_config
//           WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//             AND period_type='custom'
//             AND $4::date BETWEEN date_from AND date_to
//           ORDER BY date_from LIMIT 1
//         `;
//         const customResult = await client.query(customQuery, [
//           comp_id,
//           financial_year_id,
//           voucher_type_id,
//           transaction_date
//         ]);

//         if (customResult.rowCount === 0) {
//           throw new Error('No custom date range found for this transaction_date.');
//         }

//         const row = customResult.rows[0];
//         periodValue = row.period_value;
//         dateFrom = row.date_from;
//         dateTo = row.date_to;
//         break;
//       }

//       default:
//         periodValue = 'continuous';
//         dateFrom = null;
//         dateTo = null;
//     }

//     // 3️⃣ Check if sequence exists
//     const seqQuery = `
//       SELECT current_number
//       FROM voucher_sequence
//       WHERE config_id=$1 AND comp_id=$2 AND financial_year_id=$3
//         AND voucher_type_id=$4 AND COALESCE(user_id,0)=COALESCE($5,0)
//         AND (($6::date IS NULL AND date_from IS NULL) OR date_from=$6)
//         AND (($7::date IS NULL AND date_to IS NULL) OR date_to=$7)
//       LIMIT 1
//     `;
//     const seqResult = await client.query(seqQuery, [
//       config_id,
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       user_id,
//       dateFrom,
//       dateTo
//     ]);

//     let nextNumber;
//     if (seqResult.rowCount > 0) {
//       nextNumber = seqResult.rows[0].current_number + 1;
//       await client.query(
//         `UPDATE voucher_sequence
//          SET current_number=$1, updated_at=NOW()
//          WHERE config_id=$2 AND comp_id=$3 AND financial_year_id=$4 AND voucher_type_id=$5
//            AND COALESCE(user_id,0)=COALESCE($6,0)
//            AND (($7::date IS NULL AND date_from IS NULL) OR date_from=$7)
//            AND (($8::date IS NULL AND date_to IS NULL) OR date_to=$8)`,
//         [nextNumber, config_id, comp_id, financial_year_id, voucher_type_id, user_id, dateFrom, dateTo]
//       );
//     } else {
//       nextNumber = start_number;
//       await client.query(
//         `INSERT INTO voucher_sequence
//           (config_id, comp_id, financial_year_id, voucher_type_id, user_id, current_number, date_from, date_to)
//          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
//         [config_id, comp_id, financial_year_id, voucher_type_id, user_id, nextNumber, dateFrom, dateTo]
//       );
//     }

//     // 4️⃣ Build final voucher number
//     const voucherNumber = `${prefix || ''}${String(nextNumber).padStart(4, '0')}${suffix || ''}`;

//     res.json({
//       voucher_number: voucherNumber,
//       current_number: nextNumber,
//       config_id,
//       period_type,
//       period_value: periodValue,
//       date_from: dateFrom,
//       date_to: dateTo
//     });

//   } catch (err) {
//     console.error('Error creating voucher number:', err.message);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };


// const createVoucherNumber = async (req, res) => {
//   const client = await pool.connect();
//   try {
//     const {
//       comp_id,
//       voucher_type_id,
//       transaction_date,
//       user_id
//     } = req.body;

//     if (!comp_id || !voucher_type_id || !transaction_date) {
//       throw new Error('comp_id, voucher_type_id, and transaction_date are required.');
//     }

//     // 🧭 1️⃣ Determine Financial Year Automatically
//     let financial_year_id;
//     const fyQuery = `
//       SELECT financial_year_id, start_date, end_date, year_label
//       FROM financial_year
//       WHERE comp_id=$1 AND $2::date BETWEEN start_date AND end_date
//       LIMIT 1
//     `;
//     const fyResult = await client.query(fyQuery, [comp_id, transaction_date]);

//     if (fyResult.rowCount > 0) {
//       financial_year_id = fyResult.rows[0].financial_year_id;
//     } else {
//       // Create new financial year automatically if missing
//       const txDate = new Date(transaction_date);
//       const year = txDate.getMonth() >= 3 ? txDate.getFullYear() : txDate.getFullYear() - 1; // FY starts in April
//       const start_date = new Date(year, 3, 1); // April 1
//       const end_date = new Date(year + 1, 2, 31); // March 31 next year
//       const year_label = `${year}-${(year + 1).toString().slice(-2)}`;

//       const insertFY = `
//         INSERT INTO financial_year (comp_id, start_date, end_date, year_label, is_active)
//         VALUES ($1, $2, $3, $4, true)
//         RETURNING financial_year_id
//       `;
//       const insertResult = await client.query(insertFY, [
//         comp_id,
//         start_date,
//         end_date,
//         year_label
//       ]);
//       financial_year_id = insertResult.rows[0].financial_year_id;
//     }

//     // ⚙️ 2️⃣ Fetch config (user-specific first, then company default)
//     const configQuery = `
//       SELECT config_id, prefix, suffix, start_number, period_type, period_value, date_from, date_to
//       FROM voucher_number_config
//       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//         AND (user_id=$4 OR user_id IS NULL)
//       ORDER BY user_id NULLS LAST
//       LIMIT 1
//     `;
//     let configResult = await client.query(configQuery, [
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       user_id
//     ]);

//     // 🧩 If config doesn’t exist, create default
//     if (configResult.rowCount === 0) {
//       const insertConfigQuery = `
//         INSERT INTO voucher_number_config
//           (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type, created_by)
//         VALUES ($1,$2,$3,'VCH-','',1,'continuous',$4)
//         RETURNING config_id, prefix, suffix, start_number, period_type
//       `;
//       const insertConfigResult = await client.query(insertConfigQuery, [
//         comp_id,
//         financial_year_id,
//         voucher_type_id,
//         user_id
//       ]);
//       configResult = insertConfigResult;
//     }

//     const { config_id, prefix, suffix, start_number, period_type } = configResult.rows[0];
//     const txDate = new Date(transaction_date);
//     let periodValue, dateFrom, dateTo;

//     // 📅 3️⃣ Determine period value and date range
//     const year = txDate.getFullYear();
//     const month = txDate.getMonth();
//     switch (period_type) {
//       case 'yearly':
//         periodValue = `${year}`;
//         dateFrom = new Date(year, 0, 1);
//         dateTo = new Date(year, 11, 31);
//         break;

//       case 'monthly':
//         periodValue = `${year}-${String(month + 1).padStart(2, '0')}`;
//         dateFrom = new Date(year, month, 1);
//         dateTo = new Date(year, month + 1, 0);
//         break;

//       case 'quarterly': {
//         const quarter = Math.floor(month / 3) + 1;
//         periodValue = `${year}-Q${quarter}`;
//         dateFrom = new Date(year, (quarter - 1) * 3, 1);
//         dateTo = new Date(year, quarter * 3, 0);
//         break;
//       }

//       case 'custom': {
//         // Find custom config matching transaction_date
//         const customQuery = `
//           SELECT config_id, date_from, date_to, period_value
//           FROM voucher_number_config
//           WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
//             AND period_type='custom'
//             AND $4::date BETWEEN date_from AND date_to
//           ORDER BY date_from LIMIT 1
//         `;
//         const customResult = await client.query(customQuery, [
//           comp_id,
//           financial_year_id,
//           voucher_type_id,
//           transaction_date
//         ]);

//         if (customResult.rowCount === 0) {
//           throw new Error('No custom date range found for this transaction_date.');
//         }

//         const row = customResult.rows[0];
//         periodValue = row.period_value;
//         dateFrom = row.date_from;
//         dateTo = row.date_to;
//         break;
//       }

//       default:
//         periodValue = 'continuous';
//         dateFrom = null;
//         dateTo = null;
//     }

//     // 🔢 4️⃣ Check or create voucher sequence
//     const seqQuery = `
//       SELECT current_number
//       FROM voucher_sequence
//       WHERE config_id=$1 AND comp_id=$2 AND financial_year_id=$3
//         AND voucher_type_id=$4 AND COALESCE(user_id,0)=COALESCE($5,0)
//         AND (($6::date IS NULL AND date_from IS NULL) OR date_from=$6)
//         AND (($7::date IS NULL AND date_to IS NULL) OR date_to=$7)
//       LIMIT 1
//     `;
//     const seqResult = await client.query(seqQuery, [
//       config_id,
//       comp_id,
//       financial_year_id,
//       voucher_type_id,
//       user_id,
//       dateFrom,
//       dateTo
//     ]);

//     let nextNumber;
//     if (seqResult.rowCount > 0) {
//       nextNumber = seqResult.rows[0].current_number + 1;
//       await client.query(
//         `UPDATE voucher_sequence
//          SET current_number=$1, updated_at=NOW()
//          WHERE config_id=$2 AND comp_id=$3 AND financial_year_id=$4 AND voucher_type_id=$5
//            AND COALESCE(user_id,0)=COALESCE($6,0)
//            AND (($7::date IS NULL AND date_from IS NULL) OR date_from=$7)
//            AND (($8::date IS NULL AND date_to IS NULL) OR date_to=$8)`,
//         [nextNumber, config_id, comp_id, financial_year_id, voucher_type_id, user_id, dateFrom, dateTo]
//       );
//     } else {
//       nextNumber = start_number;
//       await client.query(
//         `INSERT INTO voucher_sequence
//           (config_id, comp_id, financial_year_id, voucher_type_id, user_id, current_number, date_from, date_to)
//          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
//         [config_id, comp_id, financial_year_id, voucher_type_id, user_id, nextNumber, dateFrom, dateTo]
//       );
//     }

//     // 🧾 5️⃣ Build final voucher number
//     const voucherNumber = `${prefix || ''}${String(nextNumber).padStart(4, '0')}${suffix || ''}`;

//     res.json({
//       voucher_number: voucherNumber,
//       current_number: nextNumber,
//       financial_year_id,
//       config_id,
//       period_type,
//       period_value: periodValue,
//       date_from: dateFrom,
//       date_to: dateTo
//     });

//   } catch (err) {
//     console.error('Error creating voucher number:', err.message);
//     res.status(500).json({ error: err.message });
//   } finally {
//     client.release();
//   }
// };

const createVoucherNumber = async (req, res) => {
  const client = await pool.connect();
  try {
    let { comp_id, voucher_type_id, user_id, date_from, date_to, prefix, suffix, start_number, period_type } = req.body;

    if (!comp_id || !voucher_type_id || !date_from || !date_to) {
      return res.status(400).json({ error: 'comp_id, voucher_type_id, date_from and date_to are required' });
    }

    const txDateFrom = new Date(date_from);
    const txDateTo = new Date(date_to);

    // ------------------- Determine financial year -------------------
    let fyResult = await client.query(
      `SELECT financial_year_id FROM financial_year
       WHERE comp_id=$1
         AND $2::date BETWEEN start_date AND end_date
       LIMIT 1`,
      [comp_id, txDateFrom]
    );

    let financial_year_id;
    if (fyResult.rowCount === 0) {
      // Create new financial year based on input dates
      const yearLabel = `${txDateFrom.getFullYear()}-${txDateTo.getFullYear()}`;
      const insertFy = await client.query(
        `INSERT INTO financial_year(comp_id, start_date, end_date, year_label, is_active, is_locked, created_at, updated_at)
         VALUES ($1,$2,$3,$4,TRUE,FALSE,NOW(),NOW())
         RETURNING financial_year_id`,
        [comp_id, txDateFrom, txDateTo, yearLabel]
      );
      financial_year_id = insertFy.rows[0].financial_year_id;
    } else {
      financial_year_id = fyResult.rows[0].financial_year_id;
    }

    // ------------------- Fetch or create voucher config -------------------
    let configResult = await client.query(
      `SELECT config_id, prefix, suffix, start_number, period_type
       FROM voucher_number_config
       WHERE comp_id=$1 AND financial_year_id=$2 AND voucher_type_id=$3
         AND (user_id=$4 OR user_id IS NULL)
       ORDER BY user_id NULLS LAST
       LIMIT 1`,
      [comp_id, financial_year_id, voucher_type_id, user_id]
    );

    if (configResult.rowCount === 0) {
      const insertConfigResult = await client.query(
        `INSERT INTO voucher_number_config
         (comp_id, financial_year_id, voucher_type_id, prefix, suffix, start_number, period_type, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING config_id, prefix, suffix, start_number, period_type`,
        [comp_id, financial_year_id, voucher_type_id, prefix || 'VCH-', suffix || '', start_number || 1, period_type || 'continuous', user_id]
      );
      configResult = insertConfigResult;
    }

    const { config_id, prefix: cfgPrefix, suffix: cfgSuffix, start_number: cfgStart, period_type: cfgPeriod } = configResult.rows[0];

    // ------------------- Insert / Update voucher sequence -------------------
    let seqResult = await client.query(
      `SELECT current_number
       FROM voucher_sequence
       WHERE config_id=$1 AND comp_id=$2 AND financial_year_id=$3 AND voucher_type_id=$4
         AND COALESCE(user_id,0)=COALESCE($5,0)
       LIMIT 1`,
      [config_id, comp_id, financial_year_id, voucher_type_id, user_id]
    );

    let nextNumber;
    if (seqResult.rowCount > 0) {
      nextNumber = seqResult.rows[0].current_number + 1;
      await client.query(
        `UPDATE voucher_sequence
         SET current_number=$1, updated_at=NOW()
         WHERE config_id=$2 AND comp_id=$3 AND financial_year_id=$4 AND voucher_type_id=$5
           AND COALESCE(user_id,0)=COALESCE($6,0)`,
        [nextNumber, config_id, comp_id, financial_year_id, voucher_type_id, user_id]
      );
    } else {
      nextNumber = cfgStart;
      await client.query(
        `INSERT INTO voucher_sequence
         (config_id, comp_id, financial_year_id, voucher_type_id, user_id, current_number, date_from, date_to)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [config_id, comp_id, financial_year_id, voucher_type_id, user_id, nextNumber, txDateFrom, txDateTo]
      );
    }

    const voucherNumber = `${cfgPrefix || ''}${String(nextNumber).padStart(4, '0')}${cfgSuffix || ''}`;

    res.json({
      voucher_number: voucherNumber,
      current_number: nextNumber,
      config_id,
      period_type: cfgPeriod,
      date_from: txDateFrom,
      date_to: txDateTo
    });
  } catch (err) {
    console.error('Error creating voucher number:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};


const getVoucherNumberList = async (req, res) => {
  try {
    const { comp_id, financial_year_id, voucher_type_id } = req.query;

    let query = `
      SELECT 
        vs.sequence_id,
        vs.config_id,
        vs.comp_id,
        vs.financial_year_id,
        vs.voucher_type_id,
        vs.user_id,
        vs.current_number,
        vs.date_from,
        vs.date_to,
        vnc.prefix,
        vnc.suffix,
        vnc.start_number,
        vnc.period_type,
        vnc.period_value,
        vt.voucher_type_name
      FROM voucher_sequence vs
      JOIN voucher_number_config vnc ON vs.config_id = vnc.config_id
      JOIN voucher_types vt ON vs.voucher_type_id = vt.voucher_type_id
      WHERE 1=1
    `;
    const params = [];

    if (comp_id) {
      params.push(comp_id);
      query += ` AND vs.comp_id=$${params.length}`;
    }
    if (financial_year_id) {
      params.push(financial_year_id);
      query += ` AND vs.financial_year_id=$${params.length}`;
    }
    if (voucher_type_id) {
      params.push(voucher_type_id);
      query += ` AND vs.voucher_type_id=$${params.length}`;
    }

    query += ` ORDER BY vs.voucher_type_id, vnc.period_type, vnc.period_value`;

    const result = await pool.query(query, params);

    const formatted = result.rows.map(row => ({
      ...row,
      date_from: row.date_from ? row.date_from.toISOString().split('T')[0] : null,
      date_to: row.date_to ? row.date_to.toISOString().split('T')[0] : null,
      voucher_number_preview:
        `${row.prefix || ''}${String(row.current_number || row.start_number || 1).padStart(4, '0')}${row.suffix || ''}`
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching voucher number list:', err.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

module.exports = { createVoucherNumber, getVoucherNumberList };