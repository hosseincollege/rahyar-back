import type { WorkflowProcessDefinition } from './workflow-types';

/** Mission workflow definition. Keep each process in its own definition file. */
export const missionWorkflow: WorkflowProcessDefinition = {
  key: 'mission',
  title: 'گردش‌کار مأموریت ۳۶۵',
  description: 'ثبت مأموریت، بررسی صاحب مأموریت، تأیید مدیر و ثبت حواله و پرداخت.',
  initialStep: 'owner_review',
  assignments: [
    { key: 'owner', label: 'صاحب مأموریت' },
    { key: 'accounting', label: 'مسئول حسابداری' },
  ],
  payloadFields: [
    { key: 'description', label: 'شرح مأموریت', type: 'textarea', required: true, maxLength: 4000 },
    { key: 'startDate', label: 'تاریخ شروع', type: 'date', required: true, maxLength: 80 },
    { key: 'endDate', label: 'تاریخ پایان', type: 'date', maxLength: 80 },
    { key: 'distance', label: 'کیلومتر', type: 'number', maxLength: 80 },
    { key: 'companions', label: 'نفرات همراه', maxLength: 500 },
    { key: 'nodes', label: 'نودها', maxLength: 4000 },
    { key: 'estimatedAmount', label: 'مبلغ برآوردی', type: 'number', maxLength: 80 },
  ],
  steps: [
    { key: 'owner_review', label: 'بررسی صاحب مأموریت', assignee: 'owner' },
    { key: 'manager_approval', label: 'شماره‌گذاری و تأیید مدیر', assignee: 'administrator' },
    { key: 'accounting_transfer', label: 'ارجاع به حسابداری', assignee: 'accounting' },
    { key: 'payment', label: 'ثبت پرداخت', assignee: 'accounting' },
    { key: 'completed', label: 'تکمیل‌شده', assignee: 'owner', },
  ],
  actions: [
    { key: 'owner_confirm', label: 'تأیید اطلاعات مأموریت', from: 'owner_review', to: 'manager_approval', assignee: 'owner', assignNumber: true, editPayload: true },
    { key: 'owner_return', label: 'بازگشت برای اصلاح', from: 'owner_review', to: 'returned', assignee: 'owner', terminal: true, requiresNote: true },
    { key: 'approve', label: 'تأیید مأموریت', from: 'manager_approval', to: 'accounting_transfer', assignee: 'administrator' },
    { key: 'reject', label: 'رد مأموریت', from: 'manager_approval', to: 'rejected', assignee: 'administrator', terminal: true, requiresNote: true },
    { key: 'issue_transfer', label: 'ثبت حواله', from: 'accounting_transfer', to: 'payment', assignee: 'accounting', needsTransferReference: true },
    { key: 'mark_paid', label: 'ثبت پرداخت و اتمام', from: 'payment', to: 'completed', assignee: 'accounting', terminal: true },
  ],
};

import { ticketWorkflow } from './ticket.workflow';
import { inventoryWorkflow } from './inventory.workflow';
import { invoiceWorkflow } from './invoice.workflow';

export const workflowProcesses = [ticketWorkflow, inventoryWorkflow, invoiceWorkflow, missionWorkflow] as const;
