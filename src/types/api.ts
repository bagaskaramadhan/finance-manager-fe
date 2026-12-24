export type AccountType = 'BANK' | 'E_WALLET' | 'CASH' | 'INVESTMENT' | 'SAVINGS';

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'SAVING';

export type GoalStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  expiresIn: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  balance: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AccountBreakdown {
  type: AccountType;
  total: number;
  count: number;
}

export interface AccountsSummary {
  totalBalance: number;
  activeAccountsCount: number;
  totalAccountsCount: number;
  breakdownByType: AccountBreakdown[];
  cashflow: {
    totalIncome: number;
    totalExpense: number;
    totalSaving: number;
    netCashflow: number;
    savingsRatePercent: number;
  };
}

export interface Transaction {
  id: string;
  accountId: string;
  destinationAccountId: string | null;
  type: TransactionType;
  amount: number;
  category: string;
  description: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface Goal {
  id: string;
  name: string;
  linkedAccountId: string | null;
  targetAmount: number;
  currentAmount: number;
  remainingAmount: number;
  progressPercent: number;
  deadline: string | null;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ApiSuccess<T> {
  success: true;
  message?: string;
  data: T;
  pagination?: Pagination;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
