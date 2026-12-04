import type { WorkflowProcessDefinition } from './workflow-types';

/** Generic invoice approval workflow; it does not post accounting entries or guess an invoice-row link. */
export const invoiceWorkflow: WorkflowProcessDefinition = {
  key: 'invoice', title: 'گردش‌کار فاکتورها', description: 'ثبت فاکتور، بررسی حسابداری، تأیید و ثبت مرجع پرداخت.', initialStep: 'accounting_review',
  assignments: [{ key: 'requester', label: 'ثبت‌کننده' }, { key: 'accounting', label: 'کارشناس حسابداری' }, { key: 'approver', label: 'تأییدکننده' }],
  payloadFields: [
    { key: 'invoiceNumber', label: 'شمارهٔ فاکتور', required: true, maxLength: 120 }, { key: 'supplier', label: 'فروشنده', required: true, maxLength: 240 },
    { key: 'invoiceDate', label: 'تاریخ فاکتور', type: 'date', maxLength: 40 }, { key: 'amount', label: 'مبلغ', type: 'number', required: true, maxLength: 80 },
    { key: 'description', label: 'شرح', type: 'textarea', maxLength: 3000 },
  ],
  steps: [{ key: 'accounting_review', label: 'بررسی حسابداری', assignee: 'accounting' }, { key: 'approval', label: 'تأیید فاکتور', assignee: 'approver' }, { key: 'payment', label: 'ثبت پرداخت', assignee: 'accounting' }, { key: 'completed', label: 'تکمیل‌شده', assignee: 'requester' }],
  actions: [
    { key: 'verify_invoice', label: 'تأیید بررسی حسابداری', from: 'accounting_review', to: 'approval', assignee: 'accounting', editPayload: true },
    { key: 'return_invoice', label: 'بازگشت برای اصلاح', from: 'accounting_review', to: 'returned', assignee: 'accounting', terminal: true, requiresNote: true },
    { key: 'approve_invoice', label: 'تأیید فاکتور', from: 'approval', to: 'payment', assignee: 'approver' },
    { key: 'reject_invoice', label: 'رد فاکتور', from: 'approval', to: 'rejected', assignee: 'approver', terminal: true, requiresNote: true },
    { key: 'record_payment', label: 'ثبت مرجع پرداخت و اتمام', from: 'payment', to: 'completed', assignee: 'accounting', terminal: true, needsTransferReference: true },
  ],
};
