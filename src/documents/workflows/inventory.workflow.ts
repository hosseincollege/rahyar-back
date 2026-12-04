import type { WorkflowProcessDefinition } from './workflow-types';

/** Generic inventory workflow; it does not mutate stock or imply a link to an inventory record. */
export const inventoryWorkflow: WorkflowProcessDefinition = {
  key: 'inventory', title: 'گردش‌کار انبار', description: 'ثبت درخواست کالا، بررسی انبار، تأیید و ثبت نتیجهٔ تحویل.', initialStep: 'store_review',
  assignments: [{ key: 'requester', label: 'درخواست‌کننده' }, { key: 'storekeeper', label: 'مسئول انبار' }, { key: 'approver', label: 'تأییدکننده' }],
  payloadFields: [
    { key: 'item', label: 'کالا یا تجهیز', required: true, maxLength: 240 }, { key: 'quantity', label: 'تعداد', type: 'number', required: true, maxLength: 40 },
    { key: 'reason', label: 'علت درخواست', type: 'textarea', required: true, maxLength: 3000 }, { key: 'reference', label: 'شناسه یا مرجع انبار', maxLength: 120 },
  ],
  steps: [{ key: 'store_review', label: 'بررسی موجودی انبار', assignee: 'storekeeper' }, { key: 'approval', label: 'تأیید درخواست', assignee: 'approver' }, { key: 'fulfillment', label: 'ثبت نتیجهٔ تحویل', assignee: 'storekeeper' }, { key: 'completed', label: 'تکمیل‌شده', assignee: 'requester' }],
  actions: [
    { key: 'available', label: 'تأیید موجودی و ارجاع', from: 'store_review', to: 'approval', assignee: 'storekeeper' },
    { key: 'unavailable', label: 'رد به‌علت نبود موجودی', from: 'store_review', to: 'rejected', assignee: 'storekeeper', terminal: true, requiresNote: true },
    { key: 'approve_request', label: 'تأیید درخواست', from: 'approval', to: 'fulfillment', assignee: 'approver' },
    { key: 'reject_request', label: 'رد درخواست', from: 'approval', to: 'rejected', assignee: 'approver', terminal: true, requiresNote: true },
    { key: 'record_delivery', label: 'ثبت تحویل کالا', from: 'fulfillment', to: 'completed', assignee: 'storekeeper', terminal: true, needsTransferReference: true },
  ],
};
