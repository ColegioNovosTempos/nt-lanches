export type MealType = 'bebida' | 'comestivel' | 'completo';

export interface Employee {
  id: string;
  name: string;
  registration: string;
  department: string;
  qrCode: string;
  createdAt: Date;
}

export interface Withdrawal {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeRegistration: string;
  mealType: MealType;
  date: Date;
}

export interface DailyStats {
  total: number;
  bebida: number;
  comestivel: number;
  completo: number;
}
