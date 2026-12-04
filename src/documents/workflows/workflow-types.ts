/** `administrator` is the built-in organization role; other values refer to a user assignment key. */
export type WorkflowAssignment = string;

export type WorkflowStepDefinition = {
  key: string;
  label: string;
  assignee: WorkflowAssignment;
};

export type WorkflowActionDefinition = {
  key: string;
  label: string;
  from: string;
  to: string;
  assignee: WorkflowAssignment;
  terminal?: boolean;
  assignNumber?: boolean;
  needsTransferReference?: boolean;
  editPayload?: boolean;
  requiresNote?: boolean;
};

export type WorkflowProcessDefinition = {
  key: string;
  title: string;
  description: string;
  initialStep: string;
  assignments: readonly { key: string; label: string }[];
  payloadFields: readonly { key: string; label: string; type?: 'text' | 'textarea' | 'date' | 'number'; required?: boolean; maxLength?: number }[];
  steps: readonly WorkflowStepDefinition[];
  actions: readonly WorkflowActionDefinition[];
};
