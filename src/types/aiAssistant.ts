export interface AiExecutedAction {
  id: string;
  type: 'DAILY_REPORT' | 'WORK_ORDER' | 'SCM_JOB' | 'INVENTORY_MOVEMENT';
  title: string;
  detail: string;
  status: 'success' | 'blocked' | 'error';
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actions?: AiExecutedAction[];
  isBlocked?: boolean;
}

export interface AiTaskSummaryItem {
  code: string;
  kind: 'EII_WO' | 'DAILY_REPORT' | 'SCM_JOB';
  title: string;
  category: string;
  pic: string;
  placement: string;
  date: string;
  status: string;
  description: string;
}

export interface AiInventorySummaryItem {
  itemId: string;
  itemNumber: string;
  itemName: string;
  fieldName: string;
  unit: string;
  sisaStock: number;
  unitPrice: number;
}

export interface AiWorkspaceSnapshot {
  currentDate: string;
  currentTimeWib: string;
  greetingTimeOfDay: 'pagi' | 'siang' | 'sore' | 'malam';
  user: {
    displayName: string;
    jobTitle: string;
    region: string;
    workPlacement: string;
    allowedPlacements: string[];
    canEditActivity: boolean;
    canEditInventory: boolean;
  };
  availableFields: string[];
  availableDestinations: string[];
  todayTasksSummary: AiTaskSummaryItem[];
  inventorySummary: AiInventorySummaryItem[];
}

export interface AiToolCallDescriptor {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

export interface AiToolResultPayload {
  id?: string;
  name: string;
  response: Record<string, unknown>;
}

export type AiAssistantApiResponse =
  | {
      status: 'final';
      reply: string;
      blocked?: boolean;
    }
  | {
      status: 'tool_calls';
      conversationContents: unknown[];
      toolCalls: AiToolCallDescriptor[];
    };
