export type MealType = 'bebida' | 'comestivel' | 'completo';
export type Period = 'morning' | 'afternoon';

export interface Employee {
  id: string;
  name: string;
  registration: string;
  department: string;
  qrCode: string;
  canWithdraw: boolean;
  allowedPeriods: Period[];
  maxWithdrawalsPerDay?: number;
  specialSchedule?: {
    startTime: string;
    endTime: string;
  };
  unit: string;
  createdAt: Date;
}

export interface Withdrawal {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeRegistration: string;
  employeeDepartment?: string;
  mealType: MealType;
  period: Period;
  date: Date;
  isManual?: boolean;
  unit?: string;
}

export interface DailyStats {
  total: number;
  bebida: number;
  comestivel: number;
  completo: number;
}

export interface SystemSettings {
  morningStart: string;
  morningEnd: string;
  afternoonStart: string;
  afternoonEnd: string;
  adminPin: string;
  blockAfterWithdrawal: boolean;
  maxWithdrawalsPerDay: number;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  morningStart: '06:00',
  morningEnd: '12:00',
  afternoonStart: '12:00',
  afternoonEnd: '18:00',
  adminPin: '1998',
  blockAfterWithdrawal: true,
  maxWithdrawalsPerDay: 2,
};
