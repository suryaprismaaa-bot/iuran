import { ArisanGroup, ArisanGroupPayments, PaymentRecord } from "./types";

export const LIST_MONTHS = [
  "April 2026",
  "Mei 2026",
  "Juni 2026",
  "Juli 2026",
  "Agustus 2026",
  "September 2026",
  "Oktober 2026",
  "November 2026",
  "Desember 2026",
  "Januari 2027",
  "Februari 2027",
  "Maret 2027"
];

export const TREASURER_INFO = {
  name: "Nur Hikmatuz Zaimah",
  phone: "0858-5242-5692",
  phoneWhatsApp: "6285852425692",
  bcaAccount: "101343005",
  ebillName: "Nur Hikmatuz Zaimah"
};

export const INITIAL_GROUPS: ArisanGroup[] = [
  {
    id: "G1",
    headName: "Pakde Rusdi",
    members: ["Budhe Wati", "Novi"],
    columnName: "Baris Kelompok 1"
  },
  {
    id: "G2",
    headName: "Evi",
    members: ["Hilal", "Bilal", "Nihaya"],
    columnName: "Baris Kelompok 1"
  },
  {
    id: "G3",
    headName: "Ema",
    members: ["Surya", "Hamzah", "Hakim"],
    columnName: "Baris Kelompok 1"
  },
  {
    id: "G4",
    headName: "Om Acik",
    members: ["Tante Tri", "Roihan"],
    columnName: "Baris Kelompok 1"
  },
  {
    id: "G5",
    headName: "Hikam",
    members: ["Nabila", "Yudis"],
    columnName: "Baris Kelompok 2"
  },
  {
    id: "G6",
    headName: "Bu Ida",
    members: ["Om fadli", "Rizky", "Bella"],
    columnName: "Baris Kelompok 2"
  },
  {
    id: "G7",
    headName: "Om Munari",
    members: ["Tante Susi", "Yusuf", "Arya"],
    columnName: "Baris Kelompok 2"
  },
  {
    id: "G8",
    headName: "Roma",
    members: ["Tata", "Xandra"],
    columnName: "Baris Kelompok 2"
  },
  {
    id: "G9",
    headName: "Om Nasir",
    members: ["BI Maryam", "Ryan", "Wildan"],
    columnName: "Baris Kelompok 3"
  },
  {
    id: "G10",
    headName: "Om Halili",
    members: ["Bi Sufiyah", "Raja", "Zaki", "Bilqis"],
    columnName: "Baris Kelompok 3"
  },
  {
    id: "G11",
    headName: "Dani (Om Halili)",
    members: ["Istri Dhani", "Anak Dhani"],
    columnName: "Baris Kelompok 3"
  },
  {
    id: "G12",
    headName: "Om Rudi",
    members: ["Tante Rina", "Hisam", "Agam"],
    columnName: "Baris Kelompok 4"
  }
];

// Seed exact payments from Google Sheet
// Total: 1,350,000 IDR (18.75% of 7,200,000 IDR)
export const getInitialPayments = (): ArisanGroupPayments[] => {
  const defaultRecord = (month: string, date: string): PaymentRecord => ({
    month,
    amount: 50000,
    paidAt: date,
    paymentMethod: "BCA",
    isVerified: true,
    note: "Data dari Google Sheet"
  });

  const getExactPaymentsForGroup = (groupId: string): { [month: string]: PaymentRecord } => {
    const list: { [month: string]: PaymentRecord } = {};
    
    // All groups paid in April 2026
    list["April 2026"] = defaultRecord("April 2026", "2026-04-05T08:00:00Z");

    // All groups except G1 and G2 paid in Mei 2026
    if (groupId !== "G1" && groupId !== "G2") {
      list["Mei 2026"] = defaultRecord("Mei 2026", "2026-05-02T09:30:00Z");
    }

    // Juni 2026 payments: G7 (Om Munari), G8 (Roma), G10 (Om Halili)
    if (groupId === "G7" || groupId === "G8" || groupId === "G10") {
      list["Juni 2026"] = defaultRecord("Juni 2026", "2026-06-03T10:15:00Z");
    }

    // Juli 2026 payments: G7 (Om Munari), G8 (Roma)
    if (groupId === "G7" || groupId === "G8") {
      list["Juli 2026"] = defaultRecord("Juli 2026", "2026-07-04T14:20:00Z");
    }

    return list;
  };

  return INITIAL_GROUPS.map(group => ({
    groupId: group.id,
    payments: getExactPaymentsForGroup(group.id)
  }));
};
