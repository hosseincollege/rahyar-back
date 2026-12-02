import type { WorkflowProcessDefinition } from './workflow-types';

/** Mission workflow definition. Keep each process in its own definition file. */
export const missionWorkflow: WorkflowProcessDefinition = {
  key: 'mission',
  title: 'گردش‌کار مأموریت',
  description: 'ثبت مأموریت، بررسی صاحب مأموریت، تأیید مدیر و ثبت حواله و پرداخت.',
  initialStep: 'owner_review',
  payloadFields: [
    { key: 'description', required: true, maxLength: 4000 },
    { key: 'startDate', required: true, maxLength: 80 },
    { key: 'endDate', maxLength: 80 },
    { key: 'distance', maxLength: 80 },
    { key: 'companions', maxLength: 500 },
    { key: 'nodes', maxLength: 4000 },
    { key: 'estimatedAmount', maxLength: 80 },
  ],
  steps: [
    { key: 'owner_review', label: 'بررسی صاحب مأموریت', assignee: 'owner' },
    { key: 'manager_approval', label: 'شماره‌گذاری و تأیید مدیر', assignee: 'administrator' },
    { key: 'accounting_transfer', label: 'ارجاع به حسابداری', assignee: 'accounting' },
    { key: 'payment', label: 'ثبت پرداخت', assignee: 'accounting' },
    { key: 'completed', label: 'تکمیل‌شده', assignee: 'owner', },
  ],
  actions: [
    { key: 'owner_confirm', label: 'تأیید اطلاعات مأموریت', from: 'owner_review', to: 'manager_approval', assignee: 'owner', assignNumber: true },
    { key: 'owner_return', label: 'بازگشت برای اصلاح', from: 'owner_review', to: 'returned', assignee: 'owner', terminal: true, requiresNote: true },
    { key: 'approve', label: 'تأیید مأموریت', from: 'manager_approval', to: 'accounting_transfer', assignee: 'administrator' },
    { key: 'reject', label: 'رد مأموریت', from: 'manager_approval', to: 'rejected', assignee: 'administrator', terminal: true, requiresNote: true },
    { key: 'issue_transfer', label: 'ثبت حواله', from: 'accounting_transfer', to: 'payment', assignee: 'accounting', needsTransferReference: true },
    { key: 'mark_paid', label: 'ثبت پرداخت و اتمام', from: 'payment', to: 'completed', assignee: 'accounting', terminal: true },
  ],
};

export const workflowProcesses = [missionWorkflow] as const;
