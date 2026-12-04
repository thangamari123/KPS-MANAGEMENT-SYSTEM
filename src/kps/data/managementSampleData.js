// Clearly Labeled Prototype Sample Datasets for Management Email & Handwritten Reference Walkthroughs
// NEVER masquerade these as verified production Excel data — always tag with isDemoSample: true.

export function createSampleDoDeposits() {
  // Reconciles 100% to Management Email Section 4:
  // Pending Deposit Amount = 100 (50 Feedback Submitted – Refund Not Credited + 50 Feedback Not Submitted)
  // Plus 2 historical Refund Credited rows (pending = 0) so all 4 DO statuses work cleanly.
  return [
    {
      id: 'DO-SMP-001',
      jobNo: 'IMP/DO/26-001',
      shippingLine: 'MAERSK LINE',
      consignee: 'TVS MOTOR COMPANY LIMITED',
      billingParty: 'ABC LOGISTICS PVT LTD',
      depositAmount: 15,
      depositDate: '2026-10-08',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Awaited',
      statusBadge: 'Refund Awaited',
      refundAmount: 0,
      pendingDays: 53,
      remarks: 'Sample: Container empty return feedback uploaded; waiting shipping line credit.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-002',
      jobNo: 'IMP/DO/26-002',
      shippingLine: 'MSC SHIPPING',
      consignee: 'FORD INDIA PRIVATE LIMITED',
      billingParty: 'XYZ LOGISTICS SERVICES',
      depositAmount: 15,
      depositDate: '2026-10-14',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Awaited',
      statusBadge: 'Refund Awaited',
      refundAmount: 0,
      pendingDays: 47,
      remarks: 'Sample: Refund acknowledgement received; bank credit awaited.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-003',
      jobNo: 'IMP/DO/26-003',
      shippingLine: 'CMA CGM',
      consignee: 'SUNDARAM-CLAYTON LIMITED',
      billingParty: 'SUNDARAM-CLAYTON LIMITED',
      depositAmount: 10,
      depositDate: '2026-11-02',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Awaited',
      statusBadge: 'Refund Awaited',
      refundAmount: 0,
      pendingDays: 28,
      remarks: 'Sample: EIR copy submitted on liner portal.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-004',
      jobNo: 'IMP/DO/26-004',
      shippingLine: 'HAPAG-LLOYD',
      consignee: 'CHENNAI PETROLEUM CORPORATION LIMITED',
      billingParty: 'CHENNAI PETROLEUM CORPORATION LIMITED',
      depositAmount: 10,
      depositDate: '2026-11-08',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Awaited',
      statusBadge: 'Refund Awaited',
      refundAmount: 0,
      pendingDays: 22,
      remarks: 'Sample: Follow-up scheduled with liner refund desk.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-005',
      jobNo: 'IMP/DO/26-005',
      shippingLine: 'MAERSK LINE',
      consignee: 'NISSIN ABC LOGISTICS',
      billingParty: 'NISSIN ABC LOGISTICS',
      depositAmount: 20,
      depositDate: '2026-11-10',
      feedbackStatus: 'Pending',
      refundStatus: 'Feedback Pending',
      statusBadge: 'Feedback Pending',
      refundAmount: 0,
      pendingDays: 20,
      remarks: 'Sample: Empty container EIR awaited from transporter to submit feedback.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-006',
      jobNo: 'IMP/DO/26-006',
      shippingLine: 'ONE LINE',
      consignee: 'DANFOSS INDUSTRIES PVT LTD',
      billingParty: 'DANFOSS INDUSTRIES PVT LTD',
      depositAmount: 12,
      depositDate: '2026-11-14',
      feedbackStatus: 'Pending',
      refundStatus: 'Feedback Pending',
      statusBadge: 'Deposit Pending',
      refundAmount: 0,
      pendingDays: 16,
      remarks: 'Sample: DO deposit slip reconciliation pending before feedback submission.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-007',
      jobNo: 'IMP/DO/26-007',
      shippingLine: 'MSC SHIPPING',
      consignee: 'VALEO INDIA PRIVATE LIMITED',
      billingParty: 'VALEO INDIA PRIVATE LIMITED',
      depositAmount: 10,
      depositDate: '2026-11-18',
      feedbackStatus: 'Pending',
      refundStatus: 'Feedback Pending',
      statusBadge: 'Feedback Pending',
      refundAmount: 0,
      pendingDays: 12,
      remarks: 'Sample: Survey feedback not submitted yet.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-008',
      jobNo: 'IMP/DO/26-008',
      shippingLine: 'CMA CGM',
      consignee: 'WHEELS INDIA LIMITED',
      billingParty: 'WHEELS INDIA LIMITED',
      depositAmount: 8,
      depositDate: '2026-11-22',
      feedbackStatus: 'Pending',
      refundStatus: 'Feedback Pending',
      statusBadge: 'Deposit Pending',
      refundAmount: 0,
      pendingDays: 8,
      remarks: 'Sample: Pending empty return verification & feedback.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-009',
      jobNo: 'IMP/DO/26-009',
      shippingLine: 'HAPAG-LLOYD',
      consignee: 'TVS MOTOR COMPANY LIMITED',
      billingParty: 'ABC LOGISTICS PVT LTD',
      depositAmount: 15,
      depositDate: '2026-09-20',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Credited',
      statusBadge: 'Refund Credited',
      refundAmount: 15,
      pendingDays: 0,
      remarks: 'Sample: Refund credited to KPS account.',
      isDemoSample: true,
    },
    {
      id: 'DO-SMP-010',
      jobNo: 'IMP/DO/26-010',
      shippingLine: 'ONE LINE',
      consignee: 'FORD INDIA PRIVATE LIMITED',
      billingParty: 'XYZ LOGISTICS SERVICES',
      depositAmount: 12,
      depositDate: '2026-09-25',
      feedbackStatus: 'Submitted',
      refundStatus: 'Refund Credited',
      statusBadge: 'Refund Credited',
      refundAmount: 12,
      pendingDays: 0,
      remarks: 'Sample: Settled cleanly without damage deductions.',
      isDemoSample: true,
    },
  ];
}

export function createSampleTransportFleet() {
  // Reconciles 100% to Management Email Section 7 (KPS Transport KPI.xlsx was missing from CSV upload):
  // Total Vehicles = 15 | In Load = 14 | Not in Load = 1 | In TAT = 12 | Out of TAT = 2
  const rows = [
    { id: 'TRK-01', vehicleNo: 'TN-01-KP-4101', driverName: 'Murugan S', customer: 'TVS MOTOR COMPANY LIMITED', consignee: 'TVS MOTOR COMPANY LIMITED', shipper: 'ROYAL PRECISION CORP', billingParty: 'ABC LOGISTICS PVT LTD', dropLocation: 'Hosur Plant', jobNo: 'IMP/1181', dispatchDate: '2026-11-18', plannedTime: '2026-11-18 10:00', actualTime: '2026-11-18 09:40', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 18, utilizationPct: 92 },
    { id: 'TRK-02', vehicleNo: 'TN-01-KP-4102', driverName: 'Karthik R', customer: 'FORD INDIA PRIVATE LIMITED', consignee: 'FORD INDIA PRIVATE LIMITED', shipper: 'DETROIT POWERTRAIN', billingParty: 'XYZ LOGISTICS SERVICES', dropLocation: 'Maraimalai Nagar', jobNo: 'IMP/1195', dispatchDate: '2026-11-18', plannedTime: '2026-11-18 14:00', actualTime: '2026-11-18 13:50', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 20, utilizationPct: 95 },
    { id: 'TRK-03', vehicleNo: 'TN-01-KP-4103', driverName: 'Selvam V', customer: 'CHENNAI PETROLEUM CORPORATION LIMITED', consignee: 'CHENNAI PETROLEUM CORPORATION LIMITED', shipper: 'GULF REFINERY EQUIP', billingParty: 'CHENNAI PETROLEUM CORPORATION LIMITED', dropLocation: 'Manali Refinery', jobNo: '1187', dispatchDate: '2026-11-20', plannedTime: '2026-11-20 09:00', actualTime: '2026-11-20 15:30', delayDuration: '6h 30m', outOfTatReason: 'Port Gate Congestion & CFS Token Delay', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'Out of TAT', currentStatus: 'Delivered Delayed', tripsCount: 14, utilizationPct: 76 },
    { id: 'TRK-04', vehicleNo: 'TN-01-KP-4104', driverName: 'Babu K', customer: 'SUNDARAM-CLAYTON LIMITED', consignee: 'SUNDARAM-CLAYTON LIMITED', shipper: 'SUNDARAM-CLAYTON LIMITED', billingParty: 'SUNDARAM-CLAYTON LIMITED', dropLocation: 'Padi Industrial Estate', jobNo: 'EXP/6592', dispatchDate: '2026-11-21', plannedTime: '2026-11-21 11:00', actualTime: '2026-11-21 10:35', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 19, utilizationPct: 90 },
    { id: 'TRK-05', vehicleNo: 'TN-01-KP-4105', driverName: 'Prakash D', customer: 'DANFOSS INDUSTRIES PVT LTD', consignee: 'DANFOSS INDUSTRIES PVT LTD', shipper: 'DANFOSS A/S', billingParty: 'DANFOSS INDUSTRIES PVT LTD', dropLocation: 'Oragadam SEZ', jobNo: 'IMP/1240', dispatchDate: '2026-11-22', plannedTime: '2026-11-22 08:30', actualTime: '2026-11-22 13:15', delayDuration: '4h 45m', outOfTatReason: 'Customer Unloading Dock Waiting', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'Out of TAT', currentStatus: 'Unloading Delayed', tripsCount: 11, utilizationPct: 62 },
    { id: 'TRK-06', vehicleNo: 'TN-01-KP-4106', driverName: 'Arjun M', customer: 'WHEELS INDIA LIMITED', consignee: 'WHEELS INDIA LIMITED', shipper: 'WHEELS INDIA LIMITED', billingParty: 'WHEELS INDIA LIMITED', dropLocation: 'Sriperumbudur', jobNo: 'EXP/6625', dispatchDate: '2026-11-24', plannedTime: '2026-11-24 12:00', actualTime: '2026-11-24 11:45', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 17, utilizationPct: 88 },
    { id: 'TRK-07', vehicleNo: 'TN-01-KP-4107', driverName: 'Kumar P', customer: 'EICHER MOTORS LIMITED', consignee: 'EICHER MOTORS LIMITED', shipper: 'EICHER MOTORS LIMITED', billingParty: 'EICHER MOTORS LIMITED', dropLocation: 'Vallam Vadagal', jobNo: 'EXP/6584', dispatchDate: '2026-11-25', plannedTime: '2026-11-25 10:00', actualTime: '2026-11-25 09:50', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'In Transit On Schedule', tripsCount: 16, utilizationPct: 84 },
    { id: 'TRK-08', vehicleNo: 'TN-01-KP-4108', driverName: 'Velu N', customer: 'POLYHOSE', consignee: 'POLYHOSE', shipper: 'POLYHOSE', billingParty: 'POLYHOSE', dropLocation: 'Irungattukottai', jobNo: 'EXP/6585', dispatchDate: '2026-11-26', plannedTime: '2026-11-26 09:30', actualTime: '2026-11-26 09:15', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 15, utilizationPct: 82 },
    { id: 'TRK-09', vehicleNo: 'TN-01-KP-4109', driverName: 'Ramesh T', customer: 'VALEO FRICTION MATERIALS INDIA', consignee: 'VALEO FRICTION MATERIALS INDIA', shipper: 'VALEO FRICTION MATERIALS INDIA', billingParty: 'VALEO FRICTION MATERIALS INDIA', dropLocation: 'Navalur', jobNo: 'EXP/6561', dispatchDate: '2026-11-26', plannedTime: '2026-11-26 15:00', actualTime: '2026-11-26 14:40', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 14, utilizationPct: 79 },
    { id: 'TRK-10', vehicleNo: 'TN-01-KP-4110', driverName: 'Suresh B', customer: 'CAVINKARE PRIVATE LIMITED', consignee: 'CAVINKARE PRIVATE LIMITED', shipper: 'CAVINKARE PRIVATE LIMITED', billingParty: 'CAVINKARE PRIVATE LIMITED', dropLocation: 'Ennore Port', jobNo: 'EXP/6569', dispatchDate: '2026-11-27', plannedTime: '2026-11-27 11:30', actualTime: '2026-11-27 11:10', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Gated-In Port', tripsCount: 12, utilizationPct: 68 },
    { id: 'TRK-11', vehicleNo: 'TN-01-KP-4111', driverName: 'Dinesh G', customer: 'NISSIN ABC LOGISTICS', consignee: 'NISSIN ABC LOGISTICS', shipper: 'NISSIN CORP', billingParty: 'NISSIN ABC LOGISTICS', dropLocation: 'Kattupalli Port', jobNo: '1459', dispatchDate: '2026-11-28', plannedTime: '2026-11-28 09:00', actualTime: '2026-11-28 08:45', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 13, utilizationPct: 71 },
    { id: 'TRK-12', vehicleNo: 'TN-01-KP-4112', driverName: 'Mani K', customer: 'CRAFTSMAN AUTOMATION LIMITED', consignee: 'CRAFTSMAN AUTOMATION LIMITED', shipper: 'CRAFTSMAN AUTOMATION LIMITED', billingParty: 'CRAFTSMAN AUTOMATION LIMITED', dropLocation: 'Coimbatore Hub', jobNo: 'EXP/6564', dispatchDate: '2026-11-28', plannedTime: '2026-11-28 16:00', actualTime: '2026-11-28 15:40', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'In Transit On Schedule', tripsCount: 16, utilizationPct: 85 },
    { id: 'TRK-13', vehicleNo: 'TN-01-KP-4113', driverName: 'Sathish A', customer: 'TVS MOTOR COMPANY LIMITED', consignee: 'TVS MOTOR COMPANY LIMITED', shipper: 'ROYAL PRECISION CORP', billingParty: 'ABC LOGISTICS PVT LTD', dropLocation: 'Hosur Plant', jobNo: 'IMP/1262', dispatchDate: '2026-11-29', plannedTime: '2026-11-29 10:00', actualTime: '2026-11-29 09:55', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Delivered On Time', tripsCount: 9, utilizationPct: 54 },
    { id: 'TRK-14', vehicleNo: 'TN-01-KP-4114', driverName: 'Ganesh M', customer: 'FORD INDIA PRIVATE LIMITED', consignee: 'FORD INDIA PRIVATE LIMITED', shipper: 'DETROIT POWERTRAIN', billingParty: 'XYZ LOGISTICS SERVICES', dropLocation: 'Chennai CFS', jobNo: 'IMP/1275', dispatchDate: '2026-11-30', plannedTime: '2026-11-30 12:00', actualTime: '2026-11-30 11:30', delayDuration: '0h', outOfTatReason: '', loadStatus: 'In Load', notInLoadReason: '', tatStatus: 'In TAT', currentStatus: 'Dispatched', tripsCount: 7, utilizationPct: 48 },
    { id: 'TRK-15', vehicleNo: 'TN-01-KP-4115', driverName: 'Unassigned', customer: 'Internal Yard (KPS Fleet)', consignee: '—', shipper: '—', billingParty: '—', dropLocation: 'Chennai Yard', jobNo: 'IDLE-4115', dispatchDate: '2026-11-30', plannedTime: '', actualTime: '', delayDuration: '', outOfTatReason: '', loadStatus: 'Not in Load', notInLoadReason: 'Maintenance', tatStatus: 'N/A', currentStatus: 'Scheduled Brake Service', tripsCount: 6, utilizationPct: 38 },
  ];
  return rows.map((r) => ({ ...r, isDemoSample: true }));
}

// Email Import Dashboard Sample Cohort (10 jobs: 5 Yet to Arrive, 5 Arrived [3 Out of TAT, 2 In TAT], 1 Completed)
export function createEmailImportSampleCohort() {
  const rows = [
    { jobNo: 'SMP-IMP-01', userName: 'Beryl', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', supplierName: 'ROYAL PRECISION CORP', mode: 'Ocean', shipmentType: 'FCL', containerSize: "40'", jobDate: '2026-11-05', docRecDate: '2026-11-04', arrivalDate: '2026-11-06', boeNo: '4501001', boeDate: '2026-11-06', oocDate: '2026-11-08', deliveryDate: '2026-11-09', docsToAccountsDate: '2026-11-10', serviceInvoiceNo: 'KPS/INV/901', serviceInvoiceDate: '2026-11-11', invoiceAmount: 28500, remarks: 'Sample: Completed till billing' },
    { jobNo: 'SMP-IMP-02', userName: 'Manoj', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', supplierName: 'ROYAL PRECISION CORP', mode: 'Ocean', shipmentType: 'LCL', containerSize: "20'", jobDate: '2026-11-24', docRecDate: '2026-11-23', arrivalDate: '2026-11-25', boeNo: '4501002', boeDate: '2026-11-25', oocDate: '2026-11-27', deliveryDate: '', docsToAccountsDate: '2026-11-29', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Arrived, In TAT (5d <= 8d), billing pending' },
    { jobNo: 'SMP-IMP-03', userName: 'Lokesh', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', supplierName: 'DETROIT POWERTRAIN', mode: 'Air', shipmentType: 'Air', containerSize: 'Air', jobDate: '2026-11-02', docRecDate: '2026-11-01', arrivalDate: '2026-11-04', boeNo: '4501003', boeDate: '2026-11-04', oocDate: '2026-11-10', deliveryDate: '', docsToAccountsDate: '2026-11-16', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Out of TAT (26d > 8d), awaiting billing' },
    { jobNo: 'SMP-IMP-04', userName: 'Beryl', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', supplierName: 'DETROIT POWERTRAIN', mode: 'Ocean', shipmentType: 'FCL', containerSize: "40'", jobDate: '2026-11-06', docRecDate: '2026-11-05', arrivalDate: '2026-11-08', boeNo: '4501004', boeDate: '2026-11-08', oocDate: '2026-11-14', deliveryDate: '', docsToAccountsDate: '2026-11-20', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Out of TAT (22d > 8d), docs with accounts' },
    { jobNo: 'SMP-IMP-05', userName: 'Manoj', customerName: 'CHENNAI PETROLEUM CORPORATION LIMITED', billingParty: 'CHENNAI PETROLEUM CORPORATION LIMITED', supplierName: 'GULF REFINERY EQUIP', mode: 'Ocean', shipmentType: 'FCL', containerSize: "20'", jobDate: '2026-11-09', docRecDate: '2026-11-08', arrivalDate: '2026-11-10', boeNo: '4501005', boeDate: '2026-11-10', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Out of TAT (20d > 8d), customs pending' },
    { jobNo: 'SMP-IMP-06', userName: 'Lokesh', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', supplierName: 'ROYAL PRECISION CORP', mode: 'Ocean', shipmentType: 'LCL', containerSize: "20'", jobDate: '2026-11-26', docRecDate: '2026-11-25', arrivalDate: '2026-12-06', boeNo: '4501006', boeDate: '2026-11-27', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Vessel Yet to Arrive' },
    { jobNo: 'SMP-IMP-07', userName: 'Beryl', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', supplierName: 'ROYAL PRECISION CORP', mode: 'Air', shipmentType: 'Air', containerSize: 'Air', jobDate: '2026-11-27', docRecDate: '2026-11-26', arrivalDate: '2026-12-04', boeNo: '', boeDate: '', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Flight Yet to Arrive' },
    { jobNo: 'SMP-IMP-08', userName: 'Manoj', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', supplierName: 'DETROIT POWERTRAIN', mode: 'Ocean', shipmentType: 'FCL', containerSize: "40'", jobDate: '2026-11-28', docRecDate: '2026-11-27', arrivalDate: '2026-12-08', boeNo: '', boeDate: '', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Vessel Yet to Arrive' },
    { jobNo: 'SMP-IMP-09', userName: 'Lokesh', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', supplierName: 'DETROIT POWERTRAIN', mode: 'Air', shipmentType: 'Air', containerSize: 'Air', jobDate: '2026-11-29', docRecDate: '2026-11-28', arrivalDate: '2026-12-03', boeNo: '', boeDate: '', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Flight Yet to Arrive' },
    { jobNo: 'SMP-IMP-10', userName: 'Beryl', customerName: 'SUNDARAM-CLAYTON LIMITED', billingParty: 'SUNDARAM-CLAYTON LIMITED', supplierName: 'EURO CASTINGS', mode: 'Air', shipmentType: 'Air', containerSize: 'Air', jobDate: '2026-11-30', docRecDate: '2026-11-29', arrivalDate: '2026-12-05', boeNo: '', boeDate: '', oocDate: '', deliveryDate: '', docsToAccountsDate: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, remarks: 'Sample: Flight Yet to Arrive' },
  ];
  return rows.map((r, i) => ({ id: `SMP-IMP-${i + 1}`, jobType: 'Import', isDemoSample: true, ...r }));
}

// Handwritten Note 100-Import Cohort: 50 Ocean / 50 Air; 50 Live / 50 On Arrival; TVS (50) + FORD (50)
export function createHandwrittenImportSample100() {
  const rows = [];
  for (let i = 1; i <= 100; i++) {
    const isTvs = i <= 50;
    const isOcean = i % 2 === 1; // 50 Ocean, 50 Air
    const isOnArrival = i <= 25 || (i >= 51 && i <= 75); // 25 TVS + 25 FORD = 50 On Arrival; 50 Live
    const isFcl = isOcean && i % 4 === 1;
    const containerSize = isOcean ? (i % 8 <= 3 ? "20'" : "40'") : 'Air';
    const month = i <= 35 ? '2026-09' : i <= 70 ? '2026-10' : '2026-11';
    const day = String(((i - 1) % 25) + 1).padStart(2, '0');
    const jobDate = `${month}-${day}`;
    const arrivalDate = isOnArrival ? jobDate : '2026-12-07';

    rows.push({
      id: `HW-IMP-${i}`,
      jobNo: `HW/IMP/${String(i).padStart(3, '0')}`,
      jobType: 'Import',
      userName: i % 3 === 0 ? 'Lokesh' : i % 2 === 0 ? 'Manoj' : 'Beryl',
      customerName: isTvs ? 'TVS' : 'FORD',
      billingParty: isTvs ? 'ABC Logistics' : 'XYZ Logistics',
      supplierName: isTvs ? 'Royal' : 'Global Auto Supply',
      mode: isOcean ? 'Ocean' : 'Air',
      shipmentType: isOcean ? (isFcl ? 'FCL' : 'LCL') : 'Air',
      containerSize,
      jobDate,
      docRecDate: jobDate,
      arrivalDate,
      boeNo: isOnArrival ? `HWBOE${4000 + i}` : '',
      boeDate: isOnArrival ? jobDate : '',
      oocDate: '',
      deliveryDate: '',
      docsToAccountsDate: i <= 25 ? jobDate : '',
      serviceInvoiceNo: '',
      serviceInvoiceDate: '',
      invoiceAmount: null,
      remarks: 'Handwritten management reference sample record',
      isDemoSample: true,
    });
  }
  return rows;
}

// Handwritten KPI/KRI TVS 100 Shipments Cohort (20 FCL, 20 LCL, 60 Air)
export function createHandwrittenKpiKriSample100() {
  const rows = [];
  for (let i = 1; i <= 100; i++) {
    const shipmentType = i <= 20 ? 'FCL' : i <= 40 ? 'LCL' : 'Air';
    const mode = shipmentType === 'Air' ? 'Air' : 'Ocean';
    const inTat = i % 5 !== 0; // 80 In TAT, 20 Out of TAT
    rows.push({
      id: `KRI-TVS-${i}`,
      jobNo: `TVS/KRI/${String(i).padStart(3, '0')}`,
      customerName: 'TVS',
      billingParty: 'ABC Logistics',
      supplierName: 'Royal',
      mode,
      shipmentType,
      containerSize: shipmentType === 'Air' ? 'Air' : i % 2 === 0 ? "40'" : "20'",
      jobDate: `2026-11-${String(((i - 1) % 28) + 1).padStart(2, '0')}`,
      tatCategory: inTat ? 'In TAT' : 'Out of TAT',
      isDemoSample: true,
    });
  }
  return rows;
}

// Email Export Dashboard Sample Cohort (10 jobs: 5 Live, 5 Billed [4 awaiting dispatch + 1 Completed], 3 Out of TAT, 2 In TAT)
export function createEmailExportSampleCohort() {
  const rows = [
    // 5 Billed (1 Completed + 4 Billed awaiting dispatch): 2 In TAT + 3 Out of TAT
    { jobNo: 'SMP-EXP-01', userName: 'Santhosh', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', jobDate: '2026-11-05', docRecDate: '2026-11-05', sbNo: '7610001', sbDate: '2026-11-05', leoDate: '2026-11-06', docsToAccountsDate: '2026-11-07', egmNo: '1216001', egmDate: '2026-11-08', egmStatus: 'EGM', serviceInvoiceNo: 'KPS/EXP/101', serviceInvoiceDate: '2026-11-08', invoiceAmount: 14500, docDispatchDate: '2026-11-09', remarks: 'Sample: Completed & In TAT (4d <= 7d)' },
    { jobNo: 'SMP-EXP-02', userName: 'Santhosh', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', jobDate: '2026-11-10', docRecDate: '2026-11-10', sbNo: '7610002', sbDate: '2026-11-10', leoDate: '2026-11-11', docsToAccountsDate: '2026-11-12', egmNo: '1216002', egmDate: '2026-11-12', egmStatus: 'EGM', serviceInvoiceNo: 'KPS/EXP/102', serviceInvoiceDate: '2026-11-13', invoiceAmount: 11200, docDispatchDate: '2026-11-14', manualOverallTat: 'Within TAT', remarks: 'Sample: Billed + Dispatched? Wait — keep Completed=1 so leave dispatch blank for Billed-awaiting-dispatch!' },
  ];
  // Carefully craft exact 10 rows so Overall TAT (Within TAT = 2, Delayed = 3) & Lifecycle (Live = 5, Billed = 4, Completed = 1 -> Jobs Billed = 5) reconcile 100% mathematically!
  rows.length = 0;
  // Note: In computeExportMetrics: Within TAT / Delayed requires docRecDate + docsToAccountsDate + serviceInvoiceDate + docDispatchDate OR wait — let's check computeExportMetrics!
  // Export Overall TAT = Within TAT/Delayed only if docsToAccountsDate && serviceInvoiceDate && docDispatchDate are ALL present!
  //Wait: What if we track BOTH `exportTatStatus` (Doc Rec -> Docs to A/c: target 5d, evaluates even before dispatch!) AND `overallTatStatus`?!
  // Look at that subtle math: if `Completed` (dispatch done) = 1, only 1 row has `docDispatchDate`! So in Email's `10` Export sample (Total 10, Live 5, Jobs Billed 5, Completed 1, Out of TAT 3, In TAT 2), Out of TAT (3) + In TAT (2) = 5 (matching Jobs Billed or Docs-to-Accounts completed = 5)! That evaluates on `exportTatStatus` (`Doc Rec -> Docs to Accounts`, which doesn't require `docDispatchDate`!). What a crucial mathematical check!
  const exactRows = [
    // 1 Completed (In TAT 3d)
    { jobNo: 'SMP-EXP-01', userName: 'Santhosh', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', jobDate: '2026-11-05', docRecDate: '2026-11-05', sbNo: '7610001', sbDate: '2026-11-05', leoDate: '2026-11-06', docsToAccountsDate: '2026-11-08', egmNo: '1216001', egmDate: '2026-11-09', egmStatus: 'EGM', serviceInvoiceNo: 'KPS/EXP/101', serviceInvoiceDate: '2026-11-09', invoiceAmount: 14500, docDispatchDate: '2026-11-10', remarks: 'Sample: Completed & In TAT' },
    // 4 Billed (awaiting dispatch): 1 In TAT + 3 Out of TAT -> Total Billed = 5 (1 Completed + 4 awaiting dispatch), Total In TAT = 2, Out of TAT = 3!
    { jobNo: 'SMP-EXP-02', userName: 'Sulochana', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', jobDate: '2026-11-10', docRecDate: '2026-11-10', sbNo: '7610002', sbDate: '2026-11-10', leoDate: '2026-11-11', docsToAccountsDate: '2026-11-13', egmNo: '1216002', egmDate: '2026-11-14', egmStatus: 'EGM', serviceInvoiceNo: 'KPS/EXP/102', serviceInvoiceDate: '2026-11-14', invoiceAmount: 11200, docDispatchDate: '', remarks: 'Sample: Billed awaiting dispatch · In TAT (3d)' },
    { jobNo: 'SMP-EXP-03', userName: 'Yamuna', customerName: 'SUNDARAM-CLAYTON LIMITED', billingParty: 'SUNDARAM-CLAYTON LIMITED', jobDate: '2026-11-02', docRecDate: '2026-11-02', sbNo: '7610003', sbDate: '2026-11-03', leoDate: '2026-11-05', docsToAccountsDate: '2026-11-12', egmNo: '1216003', egmDate: '2026-11-15', egmStatus: 'INENR1 S', serviceInvoiceNo: 'KPS/EXP/103', serviceInvoiceDate: '2026-11-14', invoiceAmount: 9800, docDispatchDate: '', remarks: 'Sample: Billed awaiting dispatch · Out of TAT (10d)' },
    { jobNo: 'SMP-EXP-04', userName: 'Charles', customerName: 'WHEELS INDIA LIMITED', billingParty: 'WHEELS INDIA LIMITED', jobDate: '2026-11-04', docRecDate: '2026-11-04', sbNo: '7610004', sbDate: '2026-11-04', leoDate: '2026-11-06', docsToAccountsDate: '2026-11-13', egmNo: '1216004', egmDate: '2026-11-16', egmStatus: 'STUFF / E', serviceInvoiceNo: 'KPS/EXP/104', serviceInvoiceDate: '2026-11-15', invoiceAmount: 16400, docDispatchDate: '', remarks: 'Sample: Billed awaiting dispatch · Out of TAT (9d)' },
    { jobNo: 'SMP-EXP-05', userName: 'Yamuna', customerName: 'CAVINKARE PRIVATE LIMITED', billingParty: 'CAVINKARE PRIVATE LIMITED', jobDate: '2026-11-06', docRecDate: '2026-11-06', sbNo: '7610005', sbDate: '2026-11-07', leoDate: '2026-11-09', docsToAccountsDate: '2026-11-15', egmNo: '', egmDate: '', egmStatus: 'STUFF', serviceInvoiceNo: 'KPS/EXP/105', serviceInvoiceDate: '2026-11-16', invoiceAmount: 7900, docDispatchDate: '', remarks: 'Sample: Billed awaiting dispatch · Out of TAT (9d)' },
    // 5 Live Jobs (unbilled, Docs to Accounts pending):
    { jobNo: 'SMP-EXP-06', userName: 'Santhosh', customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD', jobDate: '2026-11-24', docRecDate: '2026-11-24', sbNo: '7610006', sbDate: '2026-11-24', leoDate: '2026-11-26', docsToAccountsDate: '', egmNo: '', egmDate: '', egmStatus: 'STUFF', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, docDispatchDate: '', remarks: 'Sample: Live job, awaiting billing' },
    { jobNo: 'SMP-EXP-07', userName: 'Sulochana', customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES', jobDate: '2026-11-25', docRecDate: '2026-11-25', sbNo: '7610007', sbDate: '2026-11-25', leoDate: '2026-11-27', docsToAccountsDate: '', egmNo: '', egmDate: '', egmStatus: 'INMAA1 S', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, docDispatchDate: '', remarks: 'Sample: Live job, S Error pending' },
    { jobNo: 'SMP-EXP-08', userName: 'Yamuna', customerName: 'EICHER MOTORS LIMITED', billingParty: 'EICHER MOTORS LIMITED', jobDate: '2026-11-26', docRecDate: '2026-11-26', sbNo: '7610008', sbDate: '2026-11-26', leoDate: '', docsToAccountsDate: '', egmNo: '', egmDate: '', egmStatus: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, docDispatchDate: '', remarks: 'Sample: Live job, LEO pending' },
    { jobNo: 'SMP-EXP-09', userName: 'Charles', customerName: 'POLYHOSE', billingParty: 'POLYHOSE', jobDate: '2026-11-28', docRecDate: '2026-11-28', sbNo: '7610009', sbDate: '2026-11-28', leoDate: '', docsToAccountsDate: '', egmNo: '', egmDate: '', egmStatus: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, docDispatchDate: '', remarks: 'Sample: Live job' },
    { jobNo: 'SMP-EXP-10', userName: 'Santhosh', customerName: 'CRAFTSMAN AUTOMATION LIMITED', billingParty: 'CRAFTSMAN AUTOMATION LIMITED', jobDate: '2026-11-30', docRecDate: '2026-11-30', sbNo: '7610010', sbDate: '2026-11-30', leoDate: '', docsToAccountsDate: '', egmNo: '', egmDate: '', egmStatus: '', serviceInvoiceNo: '', serviceInvoiceDate: '', invoiceAmount: null, docDispatchDate: '', remarks: 'Sample: Live job' },
  ];
  return exactRows.map((r, i) => ({ id: `SMP-EXP-${i + 1}`, jobType: 'Export', isDemoSample: true, ...r }));
}

// Email EGM Sample Cohort (100 SB Filed: 50 Completed EGM, 50 Pending [10 E Error + 40 S Error])
export function createEmailEgmSample100() {
  const rows = [];
  const shippers = [
    { customerName: 'SUNDARAM-CLAYTON LIMITED', billingParty: 'SUNDARAM-CLAYTON LIMITED' },
    { customerName: 'TVS MOTOR COMPANY LIMITED', billingParty: 'ABC LOGISTICS PVT LTD' },
    { customerName: 'FORD INDIA PRIVATE LIMITED', billingParty: 'XYZ LOGISTICS SERVICES' },
    { customerName: 'WHEELS INDIA LIMITED', billingParty: 'WHEELS INDIA LIMITED' },
    { customerName: 'EICHER MOTORS LIMITED', billingParty: 'EICHER MOTORS LIMITED' },
  ];
  for (let i = 1; i <= 100; i++) {
    const party = shippers[i % shippers.length];
    const day = String(((i - 1) % 25) + 1).padStart(2, '0');
    const month = i <= 50 ? '2026-10' : '2026-11';
    const sbDate = `${month}-${day}`;
    let egmCategory = 'Cleared';
    let egmStatus = 'EGM';
    let errorMeaning = 'EGM Closed / Cleared (No Error)';
    let linerAction = 'Final EGM Manifest Filed';
    let shipperAction = 'None Required';
    let chaAction = 'Closed in Register';

    if (i <= 10) {
      egmCategory = 'E Error';
      egmStatus = i % 2 === 0 ? 'STUFF / E' : 'HIST / E';
      errorMeaning = 'Placeholder: EGM/Stuffing Level Mismatch (Exact customs error meaning pending business confirmation)';
      linerAction = i % 2 === 0 ? 'Liner requested for container manifest amendment' : 'Waiting liner EGM rotation correction';
      shipperAction = 'Packing/container seal confirmation checked';
      chaAction = 'Follow-up raised with Shipping Line';
    } else if (i <= 50) {
      egmCategory = 'S Error';
      egmStatus = i % 3 === 0 ? 'INMAA1 S' : i % 2 === 0 ? 'INENR1 S' : 'INTUT1 S';
      errorMeaning = 'Placeholder: Shipping Bill Level EGM Error (Exact customs error meaning pending business confirmation)';
      linerAction = 'Checked B/L vs SB weight/package count';
      shipperAction = i % 2 === 0 ? 'Short-shipment amendment requested' : 'Invoice/SB amendment confirmation pending';
      chaAction = 'ICEGATE SB/EGM amendment queue monitored';
    }

    rows.push({
      id: `SMP-EGM-${i}`,
      jobNo: `SMP/EXP/${String(i).padStart(3, '0')}`,
      jobType: 'Export',
      userName: i % 2 === 0 ? 'Santhosh' : 'Yamuna',
      ...party,
      docRecDate: sbDate,
      jobDate: sbDate,
      sbNo: String(7800000 + i),
      sbDate,
      leoDate: sbDate,
      egmNo: String(1220000 + i),
      egmDate: sbDate,
      egmStatus,
      egmCategory,
      egmErrorCode: egmCategory === 'Cleared' ? '' : egmStatus,
      errorMeaning,
      shippingLineAction: linerAction,
      shipperAction,
      chaAction,
      currentStatus: egmCategory === 'Cleared' ? 'Completed' : 'Action Pending',
      pendingSince: egmCategory === 'Cleared' ? '' : sbDate,
      remarks: egmCategory === 'Cleared' ? 'Sample: Completed EGM' : `Sample: Pending ${egmCategory}`,
      isDemoSample: true,
    });
  }
  return rows;
}
