import type { WorkflowProcessDefinition } from './workflow-types';

/** Generic ticket workflow; it tracks the request lifecycle without guessing a link to a Rahcom ticket record. */
export const ticketWorkflow: WorkflowProcessDefinition = {
  key: 'ticket', title: 'گردش‌کار تیکت‌ها', description: 'ثبت درخواست، بررسی کارشناس، تأیید نتیجه و بستن گردش.', initialStep: 'review',
  assignments: [{ key: 'requester', label: 'درخواست‌کننده' }, { key: 'operator', label: 'کارشناس رسیدگی' }],
  payloadFields: [
    { key: 'subject', label: 'موضوع', required: true, maxLength: 240 }, { key: 'description', label: 'شرح درخواست', type: 'textarea', required: true, maxLength: 4000 },
    { key: 'relatedSystem', label: 'سامانهٔ مرتبط', maxLength: 240 }, { key: 'priority', label: 'اولویت', maxLength: 40 },
  ],
  steps: [{ key: 'review', label: 'بررسی کارشناس', assignee: 'operator' }, { key: 'requester_review', label: 'تأیید نتیجه توسط درخواست‌کننده', assignee: 'requester' }, { key: 'completed', label: 'بسته‌شده', assignee: 'requester' }],
  actions: [
    { key: 'start_work', label: 'پذیرش و شروع رسیدگی', from: 'review', to: 'requester_review', assignee: 'operator', editPayload: true },
    { key: 'return_ticket', label: 'بازگشت برای تکمیل اطلاعات', from: 'review', to: 'returned', assignee: 'operator', terminal: true, requiresNote: true },
    { key: 'confirm_resolution', label: 'تأیید و بستن تیکت', from: 'requester_review', to: 'completed', assignee: 'requester', terminal: true },
    { key: 'reopen_ticket', label: 'درخواست رسیدگی دوباره', from: 'requester_review', to: 'review', assignee: 'requester', requiresNote: true },
  ],
};
