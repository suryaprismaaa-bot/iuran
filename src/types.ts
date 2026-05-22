export interface ArisanGroup {
  id: string; // Group ID (e.g. "G1" to "G12")
  headName: string; // Head of Group (kepala KK)
  members: string[]; // List of family members in this group
  columnName: string; // column group category in sheet
}

export interface PaymentRecord {
  month: string; // e.g. "April 2026", "Mei 2026", etc.
  amount: number; // e.g. 50000
  paidAt: string; // ISODate
  paymentMethod: 'BCA' | 'Gopay' | 'OVO' | 'Dana' | 'QRIS' | 'Manual';
  isVerified: boolean;
  proofImage?: string; // base64 or placeholder
  note?: string;
}

export interface ArisanGroupPayments {
  groupId: string;
  payments: { [month: string]: PaymentRecord };
}

export interface FinancialSummary {
  saldo: number;
  target: number;
  realisasi: number; // percentage
}
