import { useState, useEffect, FormEvent } from "react";
import { 
  TrendingUp, 
  Users, 
  Receipt, 
  Send, 
  Bell, 
  Search, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Copy, 
  Check, 
  ArrowRight, 
  Calendar, 
  Sparkles,
  Info,
  CreditCard,
  UserCheck,
  Filter,
  RefreshCw,
  Eye,
  Smartphone,
  Menu,
  X,
  Trophy,
  Award,
  Table
} from "lucide-react";
import { ArisanGroupPayments, PaymentRecord } from "./types";
import { INITIAL_GROUPS, LIST_MONTHS, TREASURER_INFO, getInitialPayments } from "./data";

export default function App() {
  // --- STATE ---
  const [payments, setPayments] = useState<ArisanGroupPayments[]>(() => {
    const saved = localStorage.getItem("arisan_payments_v1");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse arisan payments from storage:", e);
      }
    }
    return getInitialPayments();
  });

  const [activeTab, setActiveTab] = useState<"dashboard" | "kelompok" | "histori" | "konfirmasi" | "pengingat" | "tabel">("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("G1");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const getCurrentSystemMonth = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const monthIdx = now.getMonth(); // 0 is January
    const monthNamesInIndonesian = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const indonesianMonthName = monthNamesInIndonesian[monthIdx];
    const formatted = `${indonesianMonthName} ${year}`;
    
    if (LIST_MONTHS.includes(formatted)) {
      return formatted;
    }
    return "Mei 2026";
  };

  const currentSystemMonth = getCurrentSystemMonth();

  // Custom interactive overlay states
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [addPaymentForm, setAddPaymentForm] = useState({
    groupId: "G1",
    month: currentSystemMonth,
    amount: 50000,
    paymentMethod: "BCA" as PaymentRecord["paymentMethod"],
    paidAt: new Date().toISOString().substring(0, 10),
    note: "Pembayaran iuran KK"
  });

  // Transfer confirmation form state
  const [confirmForm, setConfirmForm] = useState({
    groupId: "G1",
    months: [currentSystemMonth],
    customMonthsText: "",
    amount: 50000,
    paymentMethod: "BCA" as PaymentRecord["paymentMethod"],
    senderName: "",
    note: ""
  });

  // Toast notification state
  const [toast, setToast] = useState<{ message: string; type: "success" | "info" } | null>(null);
  const [selectedReminderMonth, setSelectedReminderMonth] = useState(currentSystemMonth);

  // Save payments state to local storage whenever it changes
  useEffect(() => {
    localStorage.setItem("arisan_payments_v1", JSON.stringify(payments));
  }, [payments]);

  // Utility toast displayer
  const showToast = (message: string, type: "success" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Reset to initial data
  const resetDataToDefault = () => {
    if (window.confirm("Apakah Anda yakin ingin mengatur ulang data ke default Google Sheet? Semua perubahan lokal Anda akan hilang.")) {
      setPayments(getInitialPayments());
      showToast("Data arisan berhasil diatur ulang ke default!", "info");
    }
  };

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem("arisan_last_sync_v1") || "Hari ini, 09:41";
  });

  const getRepresentativeDate = (monthName: string): string => {
    const parts = monthName.split(" ");
    const m = parts[0];
    const y = parts[1];
    const monthMap: { [key: string]: string } = {
      "April": "04-05", "Mei": "05-05", "Juni": "06-05", "Juli": "07-05",
      "Agustus": "08-05", "September": "09-05", "Oktober": "10-05", "November": "11-05",
      "Desember": "12-05", "Januari": "01-05", "Februari": "02-05", "Maret": "03-05"
    };
    return `${y}-${monthMap[m] || "01"}T08:00:00Z`;
  };

  const parseCSV = (text: string): string[][] => {
    const lines: string[][] = [];
    let row: string[] = [""];
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          row[row.length - 1] += '"';
          i++; // skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        row.push("");
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') {
          i++; // skip \n
        }
        lines.push(row);
        row = [""];
      } else {
        row[row.length - 1] += char;
      }
    }
    if (row.length > 1 || row[0] !== "") {
      lines.push(row);
    }
    return lines;
  };

  const syncFromGoogleSheet = async () => {
    setIsSyncing(true);
    try {
      const url = "https://docs.google.com/spreadsheets/d/15-G69IdRi8lnUMTidmhwpKdS1P-ykYIw84euENKEsGU/gviz/tq?tqx=out:csv&gid=1555590678";
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Gagal menghubungi Google Sheet (${response.status})`);
      }
      const csvText = await response.text();
      const rows = parseCSV(csvText);

      const newPayments: ArisanGroupPayments[] = INITIAL_GROUPS.map(group => ({
        groupId: group.id,
        payments: {}
      }));

      rows.forEach(row => {
        if (row.length < 4) return;
        
        const indexStr = row[0]?.trim();
        
        const indexNum = parseInt(indexStr);
        if (!isNaN(indexNum) && indexNum >= 1 && indexNum <= 12) {
          const groupPay = newPayments[indexNum - 1];
          if (groupPay) {
            LIST_MONTHS.forEach((month, idx) => {
              const colIndex = 3 + idx;
              const cellValue = row[colIndex];
              if (cellValue && cellValue.trim() !== "") {
                const parsedVal = cellValue.replace(/\D/g, "");
                const amount = parsedVal ? parseInt(parsedVal) : 50000;
                
                const paidAtDate = getRepresentativeDate(month);
                groupPay.payments[month] = {
                  month,
                  amount: amount || 50000,
                  paidAt: paidAtDate,
                  paymentMethod: "BCA",
                  isVerified: true,
                  note: "Sinkronisasi Otomatis Google Sheet"
                };
              }
            });
          }
        }
      });

      const totalNewPaid = newPayments.reduce((sum, gp) => sum + Object.keys(gp.payments).length, 0);
      if (totalNewPaid > 0) {
        setPayments(newPayments);
        const currentTimeStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        const currentDateStr = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
        const fullSyncString = `Hari ini, ${currentTimeStr}`;
        
        setLastSyncTime(fullSyncString);
        localStorage.setItem("arisan_last_sync_v1", fullSyncString);
        showToast("Sinkronisasi real-time berhasil!", "success");
      } else {
        throw new Error("Format Google Sheet tidak dikenali atau kosong.");
      }
    } catch (error: any) {
      console.error("Sync error:", error);
      showToast(`Gagal Sinkronisasi: ${error?.message || error}`, "info");
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    syncFromGoogleSheet();
  }, []);

  // --- DERIVED METRICS ---
  const currentMonthIndex = LIST_MONTHS.indexOf(currentSystemMonth);
  const activeMonthsList = currentMonthIndex !== -1 
    ? LIST_MONTHS.slice(0, currentMonthIndex + 1)
    : [currentSystemMonth];

  // Map each group with its list of unpaid months from active (previous & current) months
  const groupsWithArrearsList = INITIAL_GROUPS.map(group => {
    const payRec = payments.find(gp => gp.groupId === group.id);
    const unpaidMonths = activeMonthsList.filter(month => !payRec || !payRec.payments[month]);
    return {
      ...group,
      unpaidMonths,
      totalArrearsAmount: unpaidMonths.length * 50000
    };
  }).filter(group => group.unpaidMonths.length > 0);

  // Map each group with its paid status of all months in LIST_MONTHS
  const groupsWithPaidDetails = INITIAL_GROUPS.map(group => {
    const payRec = payments.find(gp => gp.groupId === group.id);
    const paidMonths = LIST_MONTHS.filter(month => payRec && payRec.payments[month]);
    return {
      ...group,
      paidMonths,
      paidCount: paidMonths.length,
      totalPaidAmount: paidMonths.length * 50000
    };
  });

  const maxPaidCount = Math.max(...groupsWithPaidDetails.map(g => g.paidCount), 0);
  const topPayers = maxPaidCount > 0 
    ? groupsWithPaidDetails.filter(g => g.paidCount === maxPaidCount) 
    : [];

  const totalPaid = payments.reduce((sum, gp) => {
    const groupSum = (Object.values(gp.payments) as PaymentRecord[]).reduce((gSum, p) => gSum + p.amount, 0);
    return sum + groupSum;
  }, 0);

  const totalTarget = INITIAL_GROUPS.length * LIST_MONTHS.length * 50000; // 12 * 12 * 50kb = 7,200,000 IDR
  const realisasiPersen = totalTarget > 0 ? (totalPaid / totalTarget) * 100 : 0;

  // List of all payments formatted flatly for history ledger
  const flatPayments = payments.flatMap((gp) => {
    const groupInfo = INITIAL_GROUPS.find(g => g.id === gp.groupId);
    return Object.entries(gp.payments).map(([month, rec]) => ({
      ...(rec as PaymentRecord),
      groupId: gp.groupId,
      groupHead: groupInfo?.headName || "Unknown",
      groupMembersCount: groupInfo?.members.length || 0,
      uniqueId: `${gp.groupId}-${month}`
    }));
  }).sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());

  // Statistics of payments per month for charts
  const paymentsByMonth = LIST_MONTHS.map(month => {
    const amount = payments.reduce((sum, gp) => {
      const record = gp.payments[month];
      return sum + (record ? record.amount : 0);
    }, 0);
    const paidCount = payments.reduce((count, gp) => {
      return count + (gp.payments[month] ? 1 : 0);
    }, 0);
    return { month, amount, paidCount };
  });

  // Calculate highest contributor family
  const familyLeaderboards = INITIAL_GROUPS.map(group => {
    const record = payments.find(gp => gp.groupId === group.id);
    const monthsPaid = record ? Object.keys(record.payments).length : 0;
    const moneyPaid = record ? (Object.values(record.payments) as PaymentRecord[]).reduce((s, p) => s + p.amount, 0) : 0;
    return { ...group, id: group.id, monthsPaid, moneyPaid };
  }).sort((a, b) => b.monthsPaid - a.monthsPaid);

  // --- ACTIONS ---
  const handleTogglePayment = (groupId: string, month: string) => {
    const groupPaymentsRecord = payments.find(gp => gp.groupId === groupId);
    const hasPaid = groupPaymentsRecord ? !!groupPaymentsRecord.payments[month] : false;

    if (hasPaid) {
      if (window.confirm(`Hapus pencatatan iuran untuk ${INITIAL_GROUPS.find(g => g.id === groupId)?.headName} bulan ${month}?`)) {
        setPayments(prev => prev.map(gp => {
          if (gp.groupId === groupId) {
            const nextPayments = { ...gp.payments };
            delete nextPayments[month];
            return { ...gp, payments: nextPayments };
          }
          return gp;
        }));
        showToast(`Catatan pembayaran bulan ${month} dihapus.`, "info");
      }
    } else {
      const confirmQuick = window.confirm(`Catat Pembayaran Rp 50.000 untuk ${INITIAL_GROUPS.find(g => g.id === groupId)?.headName} bulan ${month} dengan metode BCA hari ini?`);
      if (confirmQuick) {
        setPayments(prev => prev.map(gp => {
          if (gp.groupId === groupId) {
            return {
              ...gp,
              payments: {
                ...gp.payments,
                [month]: {
                  month,
                  amount: 50000,
                  paidAt: new Date().toISOString().substring(0, 10),
                  paymentMethod: "BCA",
                  isVerified: true,
                  note: "Dicatat manual lewat panel"
                }
              }
            };
          }
          return gp;
        }));
        showToast(`Iuran ${month} berhasil dicatat!`);
      }
    }
  };

  const handleAddPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { groupId, month, amount, paymentMethod, paidAt, note } = addPaymentForm;
    
    setPayments(prev => prev.map(gp => {
      if (gp.groupId === groupId) {
        return {
          ...gp,
          payments: {
            ...gp.payments,
            [month]: {
              month,
              amount: Number(amount),
              paidAt: new Date(paidAt).toISOString(),
              paymentMethod,
              isVerified: true,
              note
            }
          }
        };
      }
      return gp;
    }));

    setIsAddingPayment(false);
    showToast(`Berhasil menyimpan pembayaran untuk ${INITIAL_GROUPS.find(g => g.id === groupId)?.headName}!`);
  };

  const handleDeleteHistoryEntry = (uniqueId: string) => {
    const [groupId, month] = uniqueId.split("-");
    const groupHeadName = INITIAL_GROUPS.find(g => g.id === groupId)?.headName || "";
    
    if (window.confirm(`Apakah Anda yakin ingin menghapus transaksi ${groupHeadName} bulan ${month}?`)) {
      setPayments(prev => prev.map(gp => {
        if (gp.groupId === groupId) {
          const nextPayments = { ...gp.payments };
          delete nextPayments[month];
          return { ...gp, payments: nextPayments };
        }
        return gp;
      }));
      showToast("Transaksi berhasil dihapus.", "info");
    }
  };

  useEffect(() => {
    const monthsCount = confirmForm.months.length;
    setConfirmForm(prev => ({
      ...prev,
      amount: monthsCount * 50000
    }));
  }, [confirmForm.months]);

  const handleSendWhatsAppConfirmation = () => {
    const selectedGroupObj = INITIAL_GROUPS.find(g => g.id === confirmForm.groupId);
    const headName = selectedGroupObj?.headName || "";
    const sender = confirmForm.senderName.trim() || headName;
    const formattedAmount = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(confirmForm.amount);
    
    const message = `*KONFIRMASI TRANSFER IURAN BANI MUDAWI* 📢

*Nama Kepala KK/Kelompok:* ${headName}
*Pengirim:* ${sender}
*Bulan Iuran:* ${confirmForm.months.join(", ")}
*Jumlah Transfer:* ${formattedAmount}
*Metode Pembayaran:* ${confirmForm.paymentMethod}
*Tanggal Transfer:* ${new Date().toLocaleDateString("id-ID")}
${confirmForm.note ? `*Catatan:* ${confirmForm.note}\n` : ""}
"Saya sudah mentransfer iuran kami tepat waktu demi kelancaran agenda keluarga kita. Mohon diperiksa nggeh Mbak Nur. Matur Nuwun 🙏"`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${TREASURER_INFO.phoneWhatsApp}?text=${encodedMessage}`;
    
    // Auto-record to local State
    setPayments(prev => prev.map(gp => {
      if (gp.groupId === confirmForm.groupId) {
        const nextPayments = { ...gp.payments };
        confirmForm.months.forEach(month => {
          nextPayments[month] = {
            month,
            amount: 50000,
            paidAt: new Date().toISOString(),
            paymentMethod: confirmForm.paymentMethod,
            isVerified: true,
            note: `Konfirmasi transfer WA oleh ${sender}`
          };
        });
        return { ...gp, payments: nextPayments };
      }
      return gp;
    }));

    window.open(whatsappUrl, "_blank");
    showToast("Membuka WhatsApp & mencatat pembayaran ke sistem offline!");
  };

  const handleSendWhatsAppReminder = (groupId: string, month: string) => {
    const groupObj = INITIAL_GROUPS.find(g => g.id === groupId);
    if (!groupObj) return;

    const message = `*PENGINGAT IURAN ARISAN BANI MUDAWI* 📣

Assalamu’alaikum, wr. wb.

Hallo Kak/Om/Tante *${groupObj.headName}*,
Mengingatkan kembali bahwa iuran/tabungan simpanan keluarga Bani Mudawi untuk bulan *${month}* sebesar *Rp 50.000* sudah bisa ditransfer nggeh.

Pembayaran mohon dilakukan tepat waktu demi kelancaran agenda keluarga kita (liburan bersama ke Villa) 🏔️✨

Silakan transfer ke Bendahara:
💳 *BCA - 101343005*
a.n Nur Hikmatuz Zaimah

Atau E-wallet (Gopay/OVO/Dana):
📱 *0858-5242-5692*
a.n Nur Hikmatuz Zaimah

Matur nuwun sanget atas bantuannya, semoga diberikan kelancaran dan panjang umur selalu. Amiin 🙏`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank");
    showToast("Membuka WhatsApp untuk mengirim pengingat!");
  };

  const handleSendWhatsAppMultipleArrears = (groupName: string, unpaidMonths: string[], totalAmount: number) => {
    const formattedAmount = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(totalAmount);
    const monthsText = unpaidMonths.join(", ");
    const message = `*TAGIHAN IURAN ARISAN BANI MUDAWI* 📣

Assalamu’alaikum, wr. wb.

Hallo Kak/Om/Tante *${groupName}*,
Meningatkan kembali bahwa terdapat iuran/tabungan simpanan keluarga Bani Mudawi yang belum terselesaikan s/d bulan ini:

📅 *Periode:* ${monthsText}
💰 *Total Tunggakan:* *${formattedAmount}*

Pembayaran mohon ditransfer tepat waktu demi kelancaran silaturahmi & agenda keluarga kita nggeh. 🙏✨

Silakan transfer ke Bendahara:
💳 *BCA - 101343005*
a.n Nur Hikmatuz Zaimah

Atau E-wallet:
📱 *0858-5242-5692*
a.n Nur Hikmatuz Zaimah

Pemberitahuan ini otomatis terkirim untuk sinkronisasi database. Matur nuwun sanget atas pengertian & kerja samanya. Saling mendoakan lancar & berkah selalu. Amiin. 🙏`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank");
    showToast("Membuka WhatsApp untuk mengirim pengingat multi-bulan!");
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast("Teks berhasil disalin!");
  };

  const getReminderTextForGroup = (groupId: string, month: string) => {
    const groupObj = INITIAL_GROUPS.find(g => g.id === groupId);
    if (!groupObj) return "";
    return `Assalamu’alaikum wr. wb. Mengingatkan Kak/Om/Tante ${groupObj.headName} untuk iuran arisan Bani Mudawi bulan ${month} sebesar Rp 50.000. Transfer ke Rekening BCA 101343005 a.n Nur Hikmatuz Zaimah nggeh. Matur nuwun 🙏`;
  };

  const filteredGroups = INITIAL_GROUPS.filter(group => {
    const matchesSearch = group.headName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          group.members.some(m => m.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  // Count family heads with unpaid records in the active reminder month
  const unpaidCountForActiveMonth = INITIAL_GROUPS.filter(g => {
    const payRec = payments.find(gp => gp.groupId === g.id);
    return !payRec || !payRec.payments[selectedReminderMonth];
  }).length;

  // Render headers uniquely based on active tabs to mimic custom theme title logic
  const getTabHeaderDetails = () => {
    switch(activeTab) {
      case "dashboard":
        return {
          title: "Monitoring Progress Iuran",
          subtitle: "Periode April 2026 – Maret 2027"
        };
      case "kelompok":
        return {
          title: "Kelola 12 Kepala Keluarga",
          subtitle: "Arisan Setoran & Transaksi Anggota"
        };
      case "tabel":
        return {
          title: "Peta Matriks Iuran (Google Sheet)",
          subtitle: "Tampilan Visual Spreadsheet & Laporan Akumulatif Real-time"
        };
      case "histori":
        return {
          title: "Buku Ledger Arus Kas",
          subtitle: "Pencatatan Sejarah Keuangan Mandiri"
        };
      case "konfirmasi":
        return {
          title: "Konfirmasi Setoran Transfer",
          subtitle: "Generator Pesan WhatsApp Bendahara"
        };
      case "pengingat":
        return {
          title: "Notifikasi Pengingat Tagihan",
          subtitle: `Scanning Masa Iuran Bulan ${selectedReminderMonth}`
        };
    }
  };

  const { title: tabTitle, subtitle: tabSubtitle } = getTabHeaderDetails();

  // Active selected group data for secondary panels
  const activeSelectedGroupObj = INITIAL_GROUPS.find(g => g.id === selectedGroup) || INITIAL_GROUPS[0];
  const activeSelectedPaymentsObj = payments.find(p => p.groupId === selectedGroup);
  const selectedGroupPaidCount = activeSelectedPaymentsObj ? Object.keys(activeSelectedPaymentsObj.payments).length : 0;

  return (
    <div id="arisan-app-container" className="flex h-screen bg-[#F8FAFC] overflow-hidden font-sans text-slate-800 antialiased selection:bg-amber-100 selection:text-amber-950">
      
      {/* Toast Notification */}
      {toast && (
        <div id="ui-toast-msg" className="fixed top-6 right-6 z-50 flex items-center gap-3 rounded-xl bg-slate-900 px-5 py-4 text-white shadow-2xl transition-all animate-bounce border border-slate-700">
          {toast.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          ) : (
            <Info className="h-5 w-5 text-amber-400" />
          )}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Mobile background backdrop overlay */}
      {isMobileMenuOpen && (
        <div 
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-30 md:hidden"
        />
      )}

      {/* Sidebar - Vibrant Indigo Theme */}
      <aside 
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-indigo-700 text-white flex flex-col transition-transform duration-300 ease-in-out shrink-0 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-amber-400 rounded-xl flex items-center justify-center shadow-md shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight leading-none text-white">ArisanPro</h1>
              <span className="text-[10px] text-amber-300 font-bold uppercase tracking-widest block mt-1 font-mono">Bani Mudawi</span>
            </div>
          </div>
          
          <nav className="space-y-1.5">
            <button 
              type="button"
              onClick={() => { setActiveTab("dashboard"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "dashboard" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">📊</span> Dashboard
            </button>
            <button 
              type="button"
              onClick={() => { setActiveTab("kelompok"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "kelompok" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">👥</span> 12 Kelompok
            </button>
            <button 
              type="button"
              onClick={() => { setActiveTab("tabel"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "tabel" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">📋</span> Tabel Iuran (Sheet)
            </button>
            <button 
              type="button"
              onClick={() => { setActiveTab("histori"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "histori" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">📜</span> Riwayat Iuran
            </button>
            <button 
              type="button"
              onClick={() => { setActiveTab("konfirmasi"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "konfirmasi" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">✉️</span> Konfirmasi WA
            </button>
            <button 
              type="button"
              onClick={() => { setActiveTab("pengingat"); setIsMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === "pengingat" 
                  ? "bg-indigo-800 text-amber-300 shadow-md border-l-4 border-amber-400" 
                  : "hover:bg-indigo-600/70 text-white opacity-90 hover:opacity-100"
              }`}
            >
              <span className="text-base shrink-0">🔔</span> Notifikasi
            </button>
          </nav>
        </div>
        
        {/* Profile Admin Block matching the theme exactly */}
        <div className="mt-auto p-6 bg-indigo-800/50 border-t border-indigo-600/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-400 text-indigo-900 flex items-center justify-center font-black text-sm shadow-inner shrink-0">
              NH
            </div>
            <div className="overflow-hidden">
              <p className="text-[10px] uppercase font-bold tracking-wider opacity-75">Administrator</p>
              <p className="text-sm font-bold truncate italic text-amber-100">Nur Hikmatuz Z.</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Main Sticky Header */}
        <header className="h-20 bg-white border-b border-slate-200 px-6 md:px-8 flex items-center justify-between shrink-0 z-10 shadow-xs">
          <div className="flex items-center gap-3">
            <button 
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 md:hidden active:bg-slate-200"
              title="Navigasi Menu"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div>
              <h2 className="text-lg md:text-2xl font-black text-slate-900 font-display leading-tight">{tabTitle}</h2>
              <p className="text-[10px] md:text-xs text-slate-500 font-bold uppercase tracking-wider italic">
                {tabSubtitle}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={syncFromGoogleSheet}
              disabled={isSyncing}
              title="Sinkronisasi data Google Sheet sekarang secara realtime"
              className="flex items-center gap-1.5 rounded-full border border-indigo-200 hover:border-indigo-400 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-3 py-1.5 text-[10px] md:text-xs transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-3 w-3 shrink-0 ${isSyncing ? "animate-spin text-indigo-600" : ""}`} />
              {isSyncing ? "Menyinkronkan..." : "Sync Live Sheet"}
            </button>
            <button
              onClick={resetDataToDefault}
              title="Atur ulang data iuran"
              className="flex items-center gap-1.5 rounded-full border border-slate-200 hover:border-amber-400 bg-white px-3 py-1.5 text-[10px] md:text-xs font-bold text-slate-600 hover:text-indigo-900 transition-all shadow-xs"
            >
              <RefreshCw className="h-3 w-3 shrink-0" />
              Reset Data
            </button>
            <a 
              href="https://docs.google.com/spreadsheets/d/15-G69IdRi8lnUMTidmhwpKdS1P-ykYIw84euENKEsGU/edit?gid=730939088#gid=730939088"
              target="_blank" 
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-full font-bold shadow-md shadow-emerald-100 transition-all text-xs"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              Buka Google Sheet
            </a>
          </div>
        </header>

        {/* Content Body Scroll */}
        <div id="content-body-scrollable" className="p-4 md:p-6 flex-1 overflow-y-auto bg-[#F8FAFC]">
          
          {/* Top Stats - Dynamic Cards styled with bottom thick colored borders */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 shrink-0">
            
            {/* Card 1: Total Dana in Amber */}
            <div className="bg-white p-5 rounded-2xl border-b-4 border-amber-400 shadow-xs hover:shadow-md transition-shadow">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Total Dana Kas</p>
              <h3 className="text-xl md:text-2xl font-black text-indigo-700 mt-1">
                Rp {totalPaid.toLocaleString("id-ID")}
              </h3>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2 font-medium">
                <span>Realisasi Target:</span>
                <span className="font-bold text-slate-700">{realisasiPersen.toFixed(1)}%</span>
              </div>
            </div>

            {/* Card 2: Terbayar Target in Emerald */}
            <div className="bg-white p-5 rounded-2xl border-b-4 border-emerald-400 shadow-xs hover:shadow-md transition-shadow">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Rencana Anggaran</p>
              <h3 className="text-xl md:text-2xl font-black text-emerald-600 mt-1">
                Rp {totalTarget.toLocaleString("id-ID")}
              </h3>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2 font-medium">
                <span>Asumsi Bulanan:</span>
                <span className="font-bold text-slate-700">Rp 50K/KK</span>
              </div>
            </div>

            {/* Card 3: Menunggak in Rose */}
            <div className="bg-white p-5 rounded-2xl border-b-4 border-rose-400 shadow-xs hover:shadow-md transition-shadow">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Belum Setor ({selectedReminderMonth.split(" ")[0]})</p>
              <h3 className="text-xl md:text-2xl font-black text-rose-500 mt-1">
                {unpaidCountForActiveMonth} KK
              </h3>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2 font-medium">
                <span>Lunas Setoran:</span>
                <span className="font-bold text-slate-700">{12 - unpaidCountForActiveMonth} / 12 KK</span>
              </div>
            </div>

            {/* Card 4: Sisa Kekurangan in Indigo */}
            <div className="bg-white p-5 rounded-2xl border-b-4 border-indigo-400 shadow-xs hover:shadow-md transition-shadow">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Sisa Kekurangan</p>
              <h3 className="text-xl md:text-2xl font-black text-indigo-500 mt-1">
                Rp {(totalTarget - totalPaid).toLocaleString("id-ID")}
              </h3>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2 font-medium">
                <span>Sisa Angsuran KK:</span>
                <span className="font-bold text-indigo-600 font-mono">{Math.max(0, (totalTarget - totalPaid) / 50000)} Kali</span>
              </div>
            </div>

          </section>

          {/* Quick Bank & Whatsapp Banner Information always accessible */}
          <div className="relative mb-6 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-amber-50/30 p-4 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 border border-indigo-200">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Rekening Transfer Utama Bendahara</h4>
                  <p className="mt-0.5 text-xs font-semibold text-slate-800">
                    <span className="font-bold text-indigo-900 bg-indigo-100/50 px-1.5 py-0.5 rounded font-mono mr-1.5">{TREASURER_INFO.bcaAccount}</span> 
                    (BCA) a.n {TREASURER_INFO.name} • Gopay/OVO/Dana: <span className="font-semibold text-slate-700">{TREASURER_INFO.phone}</span>
                  </p>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(TREASURER_INFO.bcaAccount);
                    showToast("No Rekening BCA disalin: " + TREASURER_INFO.bcaAccount);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 hover:border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors shadow-xs"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin Rekening
                </button>
                <a
                  href={`https://wa.me/${TREASURER_INFO.phoneWhatsApp}`}
                  target="_blank"
                  rel="no-referrer"
                  className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition-colors shadow-xs"
                >
                  <Smartphone className="h-3.5 w-3.5" /> WA Bendahara
                </a>
              </div>
            </div>
          </div>

          {/* TAB 1: DASHBOARD RINGKASAN */}
          {activeTab === "dashboard" && (
            <div id="tab-content-dashboard" className="space-y-6 animate-fade-in text-slate-800">
              
              {/* Gauges & Visual Charts Section */}
              <div className="grid gap-6 lg:grid-cols-3">
                
                {/* Circular Gauge */}
                <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div>
                    <h3 className="font-bold text-slate-900 leading-tight block">Akumulasi Realisasi</h3>
                    <p className="text-xs text-slate-400 mt-1">Status total kemajuan setoran terkumpul</p>
                    
                    <div className="my-6 flex justify-center">
                      <div className="relative flex h-40 w-40 items-center justify-center">
                        <svg className="absolute top-0 left-0 h-full w-full rotate-270 transform">
                          <circle
                            cx="80"
                            cy="80"
                            r="66"
                            className="stroke-slate-100"
                            strokeWidth="11"
                            fill="none"
                          />
                          <circle
                            cx="80"
                            cy="80"
                            r="66"
                            className="stroke-indigo-600 transition-all duration-1000 ease-out"
                            strokeWidth="11"
                            strokeDasharray={2 * Math.PI * 66}
                            strokeDashoffset={2 * Math.PI * 66 * (1 - realisasiPersen / 100)}
                            strokeLinecap="round"
                            fill="none"
                          />
                        </svg>
                        
                        <div className="text-center">
                          <span className="text-3xl font-black text-slate-800">
                            {realisasiPersen.toFixed(1)}%
                          </span>
                          <p className="mt-0.5 text-[10px] font-bold text-indigo-500 tracking-wider uppercase">
                            TERSIMPAN
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-slate-200/50">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Iuran Terverifikasi:</span>
                      <span className="font-bold text-indigo-700">
                        {Math.floor(totalPaid / 50000)} / 144 Kali Bayar
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Total KK Terdaftar:</span>
                      <span className="font-bold text-slate-800">12 KK Keluarga</span>
                    </div>
                  </div>
                </div>

                {/* Custom Sized Bar Chart */}
                <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-bold text-slate-900 leading-tight">Penerimaan Dana Per Bulan</h3>
                        <p className="text-xs text-slate-400 mt-1">Simulasi nominal iuran Rp 50.000 / KK yang terkumpul saat ini</p>
                      </div>
                      <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-[9px] text-indigo-700 font-bold">
                        12 BULAN IURAN
                      </span>
                    </div>

                    {/* Render visual bar chart of monthly performance */}
                    <div className="mt-6 flex h-40 items-end justify-between gap-1.5 pb-2">
                      {paymentsByMonth.map((item, idx) => {
                        const maxPossible = 600000; // 12 * 50k
                        const percentage = (item.amount / maxPossible) * 100;
                        return (
                          <div key={idx} className="group relative flex flex-1 flex-col items-center h-full justify-end">
                            {/* Hover Status Box */}
                            <div className="absolute bottom-full mb-1 z-10 hidden rounded bg-slate-900 px-2 py-1 text-center font-mono text-[9px] text-white group-hover:block whitespace-nowrap shadow-md">
                              <div>Rp {item.amount.toLocaleString("id-ID")}</div>
                              <div className="text-amber-400 font-bold">{item.paidCount} / 12 KK Lunas</div>
                            </div>

                            {/* Bar Column with Amber Theme hover */}
                            <div className="w-full rounded bg-slate-100 transition-all duration-300 hover:bg-amber-400 min-h-[4px]" style={{ height: `${Math.max(percentage, 3)}%` }}>
                              {percentage > 0 && (
                                <div className="h-full w-full rounded bg-indigo-600 transition-all group-hover:bg-amber-500" />
                              )}
                            </div>

                            {/* Short Label */}
                            <span className="mt-2 font-mono text-[9px] text-slate-400 font-bold">
                              {item.month.split(" ")[0].substring(0, 3)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 flex gap-4 text-[10px] font-bold text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-indigo-600" />
                      <span>Iuran Masuk (Lunas Rp 50.000)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-slate-200" />
                      <span>Belum Dibayar</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Sekilas Bulan Berjalan (Current System Month Summary) */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-indigo-50 pb-3.5 mb-4 gap-2">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                      <Calendar className="h-4.5 w-4.5 text-indigo-600" />
                      Status Bulan Berjalan: <span className="text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-lg font-black">{currentSystemMonth}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Daftar KK Pembuat Setoran & Pemantauan Penunggak Bulan Ini</p>
                  </div>
                  <div className="text-[11px] font-bold text-[#4F46E5] italic">
                    Sistem otomatis menyesuaikan dengan bulan berjalan hari ini.
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left: Penunggak (Belum Setor) */}
                  <div className="bg-rose-50/40 border border-rose-100 rounded-2xl p-4">
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse animate-ease" />
                      <span className="text-xs font-black text-rose-950 uppercase">Belum Setor {currentSystemMonth.split(" ")[0]} ({INITIAL_GROUPS.filter(g => {
                        const payRec = payments.find(gp => gp.groupId === g.id);
                        return !payRec || !payRec.payments[currentSystemMonth];
                      }).length} KK)</span>
                    </div>

                    {(() => {
                      const unpaid = INITIAL_GROUPS.filter(g => {
                        const payRec = payments.find(gp => gp.groupId === g.id);
                        return !payRec || !payRec.payments[currentSystemMonth];
                      });
                      
                      return unpaid.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {unpaid.map(g => (
                            <div 
                              key={g.id}
                              onClick={() => {
                                setSelectedGroup(g.id);
                                const el = document.getElementById("content-body-scrollable");
                                if (el) {
                                  el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
                                }
                              }}
                              className="flex items-center gap-2 bg-white hover:bg-rose-50 border border-rose-200 hover:border-rose-300 rounded-xl px-3 py-1.5 cursor-pointer shadow-3xs transition-all hover:scale-[1.02]"
                            >
                              <div className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[9px] font-black">
                                {g.id.replace("G", "")}
                              </div>
                              <span className="text-xs font-bold text-slate-800">{g.headName}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-emerald-800 font-bold bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 italic">
                          Luar biasa! Semua 12 KK sudah melunasi iuran untuk bulan ini. 🎉
                        </p>
                      );
                    })()}
                  </div>

                  {/* Right: Sudah Setor (Lunas) */}
                  <div className="bg-emerald-50/30 border border-emerald-100 rounded-2xl p-4">
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-xs font-black text-emerald-950 uppercase">Sudah Setor ({12 - INITIAL_GROUPS.filter(g => {
                        const payRec = payments.find(gp => gp.groupId === g.id);
                        return !payRec || !payRec.payments[currentSystemMonth];
                      }).length} KK)</span>
                    </div>

                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                      {INITIAL_GROUPS.filter(g => {
                        const payRec = payments.find(gp => gp.groupId === g.id);
                        return payRec && payRec.payments[currentSystemMonth];
                      }).map(g => (
                        <div 
                          key={g.id}
                          className="flex items-center gap-1.5 bg-emerald-50/50 border border-emerald-150 rounded-xl px-2.5 py-1"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3px]" />
                          <span className="text-xs font-semibold text-slate-700">{g.headName}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Showcase Paling Banyak Membayar (Top Payer Spotlight) */}
                {topPayers.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-5">
                    <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-indigo-700 text-white rounded-3xl p-6 shadow-md border border-amber-400 relative overflow-hidden">
                      {/* Decorative visual elements */}
                      <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                      <div className="absolute left-1/3 -top-12 w-32 h-32 bg-amber-400/20 rounded-full blur-xl pointer-events-none" />
                      
                      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="space-y-2 max-w-xl">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-yellow-300 text-[10px] font-black tracking-wider uppercase border border-amber-400/30">
                            <Trophy className="h-3.5 w-3.5 shrink-0 text-yellow-300" /> APRESIASI SETORAN TERTINGGI 🏆
                          </span>
                          
                          <h4 className="text-xl md:text-2xl font-black tracking-tight leading-tight">
                            Apresiasi Keluarga Teladan Bani Mudawi 🌟
                          </h4>
                          
                          <p className="text-xs text-amber-50/90 leading-relaxed font-semibold">
                            Terima kasih & apresiasi setinggi-tingginya kepada {topPayers.length > 1 ? "Kepala Keluarga luar biasa berikut" : "Kepala Keluarga luar biasa ini"} yang paling tertib, rajin, dan melunasi iuran terbanyak saat ini. Kepedulian Anda adalah tiang kelancaran silaturahmi & agenda mulia Bani Mudawi. Semoga rezeki diluaskan, berkah berlipat ganda, dan selalu bernilai ibadah. Amin! 🙏✨
                          </p>
                        </div>

                        {/* Top lists display */}
                        <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 z-10">
                          {topPayers.map(g => {
                            const pct = (g.paidCount / LIST_MONTHS.length) * 100;
                            return (
                              <div 
                                key={g.id}
                                className="bg-white/10 backdrop-blur-xs border border-white/20 hover:border-white/40 p-3.5 rounded-2xl flex flex-col justify-between transition-all hover:scale-[1.02]"
                              >
                                <div className="flex items-center justify-between gap-1 mb-2">
                                  <div className="flex items-center gap-1.5">
                                    <div className="w-6 h-6 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center text-[10px] font-black">
                                      {g.id.replace("G", "")}
                                    </div>
                                    <span className="font-extrabold text-[13px] text-white tracking-tight">{g.headName}</span>
                                  </div>
                                  <span className="text-[9px] bg-indigo-900/60 text-amber-200 border border-amber-400/20 font-black px-2 py-0.5 rounded-md">
                                    {g.paidCount} Bln Lunas
                                  </span>
                                </div>

                                <div className="space-y-1">
                                  <div className="flex justify-between text-[9px] font-black text-amber-200 uppercase">
                                    <span>Kemajuan Pembayaran</span>
                                    <span>{Math.round(pct)}%</span>
                                  </div>
                                  <div className="w-full bg-indigo-950/50 rounded-full h-1.5 overflow-hidden">
                                    <div className="bg-amber-400 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                  <div className="text-[9.5px] text-white/90 font-black pt-1">
                                    Terkumpul: Rp {g.totalPaidAmount.toLocaleString("id-ID")}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Section: Tunggakan Kumulatif s/d Bulan Berjalan */}
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3.5 gap-1.5">
                    <div>
                      <h4 className="font-extrabold text-[#475569] text-xs flex items-center gap-1.5 uppercase tracking-wider">
                        <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
                        Daftar Tunggakan Akumulatif (S/d Bulan {currentSystemMonth})
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">Tunggakan dihitung dari permulaan iuran s/d bulan ini (tunggakan bulan kedepan otomatis dikecualikan).</p>
                    </div>
                    <div className="text-[10px] font-black text-rose-700 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-100 shrink-0 select-none">
                      {groupsWithArrearsList.length} KK Memiliki Arrears
                    </div>
                  </div>

                  {groupsWithArrearsList.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {groupsWithArrearsList.map(group => {
                        return (
                          <div 
                            key={group.id}
                            className="flex flex-col justify-between border border-rose-100/85 hover:border-rose-200 bg-rose-50/10 p-4 rounded-2xl transition-all hover:bg-rose-50/15 group"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2.5 border-b border-rose-100/40 pb-2.5 mb-2.5">
                                <div className="flex items-center gap-2">
                                  <div className="w-6.5 h-6.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center text-[10px] font-black group-hover:bg-rose-100 transition-colors">
                                    {group.id.replace("G", "")}
                                  </div>
                                  <div>
                                    <h5 className="font-extrabold text-slate-800 text-[13px] leading-tight">
                                      {group.headName}
                                    </h5>
                                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                                      Baris: {group.columnName || "Utama"}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="text-[14px] font-black text-rose-600 block">
                                    Rp {(group.totalArrearsAmount).toLocaleString("id-ID")}
                                  </span>
                                  <p className="text-[9px] font-bold text-slate-400 mt-0.5 uppercase tracking-wide">
                                    {group.unpaidMonths.length} Bulan Tunggakan
                                  </p>
                                </div>
                              </div>

                              <div className="mb-4">
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Rincian Bulan Belum Setor:</span>
                                <div className="flex flex-wrap gap-1 max-h-[72px] overflow-y-auto pr-1">
                                  {group.unpaidMonths.map(month => (
                                    <span 
                                      key={month}
                                      className="text-[9px] font-bold bg-white text-rose-700 border border-rose-100 px-2 py-0.5 rounded-md hover:bg-rose-50 transition-all select-none"
                                    >
                                      {month}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 border-t border-slate-100/70 pt-2.5">
                              <button
                                onClick={() => {
                                  setSelectedGroup(group.id);
                                  setAddPaymentForm({
                                    groupId: group.id,
                                    month: group.unpaidMonths[0], 
                                    amount: 50000,
                                    paymentMethod: "BCA",
                                    paidAt: new Date().toISOString().substring(0, 10),
                                    note: `Pemberesan tunggakan bulan ${group.unpaidMonths[0]}`
                                  });
                                  setIsAddingPayment(true);
                                }}
                                className="flex-1 flex items-center justify-center gap-1 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 py-1.5 rounded-xl text-[10px] font-extrabold transition-all"
                              >
                                <Plus className="h-3 w-3 text-indigo-600" />
                                Bayar Manual
                              </button>
                              
                              <button
                                onClick={() => handleSendWhatsAppMultipleArrears(group.headName, group.unpaidMonths, group.totalArrearsAmount)}
                                className="flex-1 flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 rounded-xl text-[10px] font-extrabold transition-all shadow-3xs"
                              >
                                <Send className="h-3 w-3" />
                                Tagih WA
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 bg-emerald-50/50 border border-emerald-100 p-4 rounded-2xl text-emerald-950">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      <div>
                        <p className="text-xs font-black">Lunas Sempurna! 🎉</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Seluruh 12 Kepala Keluarga Bani Mudawi sudah lunas iuran untuk bulan berjalan ini dan semua periode sebelumnya. Kerukunan luar biasa!</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Grid 12 columns with Group List & Detail Right Column */}
              <div className="grid grid-cols-12 gap-6">
                
                {/* 12 KK Group List Simulator (8 Columns on desktop size) */}
                <div className="col-span-12 lg:col-span-8 flex flex-col">
                  <h4 className="text-xs font-black text-slate-500 mb-3 ml-2 uppercase tracking-wider">
                    Daftar Urutan Kelompok Utama (Maksimal 12 KK)
                  </h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {INITIAL_GROUPS.slice(0, 6).map((group, idx) => {
                      const groupPayObj = payments.find(gp => gp.groupId === group.id);
                      const paidMonthsCount = groupPayObj ? Object.keys(groupPayObj.payments).length : 0;
                      const percentage = (paidMonthsCount / LIST_MONTHS.length) * 100;
                      const isLeader = group.id === "G1"; // Bp Ahmad Subarjo / Pakde Rusdi (Simulated leader)
                      const isSelected = selectedGroup === group.id;

                      return (
                        <div 
                          key={group.id} 
                          onClick={() => setSelectedGroup(group.id)}
                          className={`cursor-pointer border-2 p-4 rounded-2xl relative transition-all shadow-xs ${
                            isSelected 
                              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-300" 
                              : "bg-white border-slate-100 hover:border-indigo-300"
                          }`}
                        >
                          {isLeader && (
                            <div className="absolute -top-2.5 -right-2 bg-amber-400 text-[9px] font-black px-2 py-0.5 rounded-full text-amber-950 shadow-sm uppercase tracking-wide">
                              LEADER
                            </div>
                          )}
                          <p className={`text-[10px] font-bold uppercase tracking-wider ${isSelected ? "text-amber-800" : "text-slate-400"}`}>
                            Kelompok {group.id.replace("G", "")}
                          </p>
                          <h5 className="font-extrabold text-base leading-tight mb-2 text-slate-900 mt-0.5">
                            {group.headName}
                          </h5>
                          
                          {/* Mini Progress Bar inside Card */}
                          <div className="w-full bg-slate-100 h-2 rounded-full mb-1">
                            <div 
                              className={`h-2 rounded-full transition-all duration-500 ${
                                percentage >= 100 ? "bg-emerald-500" : "bg-indigo-600"
                              }`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>

                          <div className="flex justify-between text-[10px] font-bold text-slate-500">
                            <span>{paidMonthsCount}/{LIST_MONTHS.length} Terbayar</span>
                            <span className="font-mono">{percentage.toFixed(0)}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sync alert metadata banner */}
                  <div className="mt-4 flex items-center justify-between p-3.5 bg-indigo-50 rounded-2xl border border-indigo-100">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isSyncing ? "animate-spin bg-amber-500 border border-indigo-300" : "animate-pulse bg-emerald-500"}`}></span>
                      <p className="text-[11px] font-bold text-indigo-700">
                        Sinkronisasi Terakhir: 15-G69IdRi8... ({lastSyncTime})
                      </p>
                    </div>
                    <button 
                      onClick={() => setActiveTab("kelompok")}
                      className="text-[10px] font-extrabold text-indigo-900 hover:underline uppercase flex items-center gap-1"
                    >
                      Lihat Semua 12 KK <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Right Column: Dynamic Detail Member Info Panel & Activity Logs */}
                <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
                  
                  {/* Selected Group Detail Section */}
                  <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-center mb-3 pb-3 border-b border-slate-100">
                        <div>
                          <h4 className="font-black text-slate-900 text-sm">Anggota Kelompok {activeSelectedGroupObj.id.replace("G", "")}</h4>
                          <p className="text-[10px] text-slate-400 font-bold uppercase">{activeSelectedGroupObj.headName}</p>
                        </div>
                        <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-full font-bold">
                          {activeSelectedGroupObj.members.length + 1} Orang KK
                        </span>
                      </div>

                      {/* Display family names layout strictly as requested */}
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        <div className="flex items-center justify-between p-2 rounded-xl bg-[#F8FAFC] border border-slate-200/60 shadow-xs">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center font-black text-xs shadow-xs">
                              {activeSelectedGroupObj.headName.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="text-xs font-bold text-slate-800">{activeSelectedGroupObj.headName}</span>
                          </div>
                          <span className="text-[9px] font-black text-amber-900 bg-amber-200 px-2 py-0.5 rounded-md">KEPALA KK</span>
                        </div>

                        {activeSelectedGroupObj.members.map((member, mIdx) => (
                          <div key={mIdx} className="flex items-center justify-between p-2 rounded-xl bg-[#F8FAFC] border border-slate-200/60 shadow-xs">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs">
                                {member.substring(0, 2).toUpperCase()}
                              </div>
                              <span className="text-xs font-semibold text-slate-700">{member}</span>
                            </div>
                            <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">ANGGOTA</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-400">Total Iuran Terbayar:</span>
                        <span className="text-xs font-extrabold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {selectedGroupPaidCount} / 12 Bulan Lunas
                        </span>
                      </div>
                      <button 
                        onClick={() => {
                          setConfirmForm(prev => ({
                            ...prev,
                            groupId: activeSelectedGroupObj.id,
                            senderName: activeSelectedGroupObj.headName
                          }));
                          setActiveTab("konfirmasi");
                        }}
                        className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-2 text-xs font-bold transition shadow-sm"
                      >
                        <Send className="h-3 w-3" /> Konfirmasi Transfer Baru
                      </button>
                    </div>
                  </div>

                  {/* History Activity log with a dramatic dark slate aesthetic layout */}
                  <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-lg flex flex-col justify-between">
                    <div>
                      <h4 className="font-extrabold text-[11px] uppercase tracking-widest text-[#94A3B8] mb-3">Update Terakhir Kas</h4>
                      <div className="space-y-4">
                        {flatPayments.slice(0, 2).map((payment, iIndex) => (
                          <div key={payment.uniqueId || iIndex} className="flex items-start gap-2.5">
                            <div className="mt-1 w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                            <div className="overflow-hidden">
                              <p className="text-xs font-extrabold truncate text-slate-100">{payment.groupHead}</p>
                              <p className="text-[10px] text-slate-400 italic mt-0.5 truncate">
                                {payment.paymentMethod} - Rp {payment.amount.toLocaleString("id-ID")} ({payment.month})
                              </p>
                            </div>
                          </div>
                        ))}

                        {flatPayments.length === 0 && (
                          <p className="text-[11px] text-slate-400 italic">Belum ada penyetoran iuran.</p>
                        )}
                      </div>
                    </div>

                    <button 
                      onClick={() => setActiveTab("histori")}
                      className="text-[10px] font-extrabold text-[#FBBF24] hover:underline uppercase block text-left mt-4 pt-3 border-t border-slate-800"
                    >
                      Buka Record Buku Kas Lengkap →
                    </button>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* TAB 2: 12 KEPALA KELOMPOK (Daftar & Penyetoran) */}
          {activeTab === "kelompok" && (
            <div id="tab-content-kelompok" className="space-y-5 animate-fade-in text-slate-800">
              
              {/* Filter, search and action controls */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari kepala KK atau nama anggota..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-800 placeholder-slate-400 shadow-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-[10px] font-extrabold text-slate-400 hover:text-slate-600"
                    >
                      X
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setAddPaymentForm({
                        groupId: "G1",
                        month: currentSystemMonth,
                        amount: 50000,
                        paymentMethod: "BCA",
                        paidAt: new Date().toISOString().substring(0, 10),
                        note: "Penyetoran manual"
                      });
                      setIsAddingPayment(true);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-4 py-2.5 text-xs font-black text-white hover:text-amber-50 transition shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Catat Manual (Lokal)
                  </button>
                </div>
              </div>

              {/* Guide Alert box */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-[11px] text-slate-600 flex items-start gap-2.5 leading-relaxed">
                <Info className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-950">Petunjuk Interaktif:</span> Klik langsung pada sel/kotak bulan di kartu kelompok untuk mencatat atau menghapus pembayaran iuran secara cepat. Status iuran berwarna <span className="font-bold text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded">Rp 50K</span> berarti sudah lunas terbayar.
                </div>
              </div>

              {/* The 12 Main Groups List Grid */}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredGroups.map((group) => {
                  const groupPaymentsRecord = payments.find(gp => gp.groupId === group.id);
                  const totalPaidMonths = groupPaymentsRecord ? Object.keys(groupPaymentsRecord.payments).length : 0;
                  
                  return (
                    <div 
                      key={group.id} 
                      className="border border-slate-200 bg-white rounded-2xl p-5 shadow-xs flex flex-col justify-between relative hover:border-indigo-400 hover:shadow-md transition-all border-t-4 border-t-indigo-600"
                    >
                      <div>
                        {/* Title group elements */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[9px] font-bold text-indigo-700">
                                Kelompok {group.id.replace("G", "")}
                              </span>
                              <span className="text-[9px] text-[#94A3B8] font-bold uppercase tracking-wider block">
                                BARIS {group.id.replace("G", "")}
                              </span>
                            </div>
                            <h4 className="mt-1.5 text-base font-black text-slate-900 flex items-center gap-1">
                              <span className="text-amber-400 font-extrabold cursor-help" title="Kepala Keluarga">★</span>
                              {group.headName}
                            </h4>
                          </div>
                          
                          <div className="text-right">
                            <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[9px] font-extrabold text-slate-600 uppercase">
                              {totalPaidMonths} / 12 bln
                            </span>
                          </div>
                        </div>

                        {/* Expandable and styled family list */}
                        <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/40 mb-4 text-[11px]">
                          <span className="text-[9px] font-black text-slate-400 tracking-wider uppercase block mb-1">
                            Anggota Keluarga Terkait:
                          </span>
                          <div className="flex flex-wrap gap-x-2 gap-y-1">
                            <span className="font-bold text-indigo-900 underline decoration-amber-400">{group.headName}</span>
                            {group.members.map((member, idx) => (
                              <span key={idx} className="text-slate-500">• {member}</span>
                            ))}
                          </div>
                        </div>

                        {/* Interactive months setoran matrix */}
                        <div className="pt-2 border-t border-slate-100">
                          <span className="text-[9px] font-black text-[#64748B] tracking-wider uppercase block mb-2">
                            Peta Setoran Iuran (2026/2027):
                          </span>
                          
                          <div className="grid grid-cols-4 gap-1.5">
                            {LIST_MONTHS.map((month) => {
                              const record = groupPaymentsRecord?.payments[month];
                              const isPaid = !!record;
                              const monthShortcut = month.split(" ")[0].substring(0, 3) + "'" + month.split(" ")[1].substring(2);
                              
                              return (
                                <button
                                  key={month}
                                  type="button"
                                  onClick={() => handleTogglePayment(group.id, month)}
                                  title={`${group.headName} - ${month}: ${isPaid ? "LUNAS - Hapus?" : "BELUM LUNAS - Bayar?"}`}
                                  className={`flex flex-col items-center justify-center rounded-xl py-2 px-0.5 border text-center transition-all ${
                                    isPaid 
                                      ? "bg-emerald-50 border-emerald-300 text-emerald-800 text-[10px] font-black shadow-xs" 
                                      : "bg-white border-slate-200 text-slate-400 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800 text-[10px] font-medium"
                                  }`}
                                >
                                  <span className="text-[9px] font-bold tracking-tight">{monthShortcut}</span>
                                  <span className="text-[8px] font-mono mt-0.5 block font-bold">
                                    {isPaid ? "Rp 50K" : "Kosong"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Footer Trigger buttons */}
                      <div className="mt-5 pt-3.5 border-t border-slate-100 flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmForm({
                              groupId: group.id,
                              months: [LIST_MONTHS[0]],
                              customMonthsText: "",
                              amount: 50000,
                              paymentMethod: "BCA",
                              senderName: group.headName,
                              note: "Pembayaran iuran lancar"
                            });
                            setActiveTab("konfirmasi");
                          }}
                          className="text-[10px] font-black text-indigo-700 hover:text-indigo-900 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-100"
                        >
                          Konfirmasi WA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReminderMonth(LIST_MONTHS[0]);
                            handleSendWhatsAppReminder(group.id, LIST_MONTHS[0]);
                          }}
                          className="text-[10px] font-black text-emerald-800 hover:text-emerald-950 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors border border-emerald-100"
                        >
                          Kirim Pengingat
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>

              {filteredGroups.length === 0 && (
                <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200">
                  <p className="text-sm font-bold text-slate-500">Pencarian tidak cocok.</p>
                  <p className="text-xs text-slate-400 mt-1">Gunakan nama kepala keluarga atau kata kunci anggota yang berbeda.</p>
                </div>
              )}

            </div>
          )}

          {/* TAB 3: HISTORI & LEDGER BUKU KAS */}
          {activeTab === "histori" && (
            <div id="tab-content-histori" className="space-y-5 animate-fade-in text-slate-800">
              
              {/* Sub-header of books */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base leading-tight">Ledger Transaksi Iuran Keluarga</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Seluruh arus dana yang terkonfirmasi lunas dan diverifikasi bendahara</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Saring nama / catatan Ledger..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs font-semibold text-slate-800 focus:border-indigo-500 outline-none shadow-xs"
                    />
                  </div>

                  <button
                    onClick={() => {
                      setAddPaymentForm({
                        groupId: "G1",
                        month: currentSystemMonth,
                        amount: 50000,
                        paymentMethod: "BCA",
                        paidAt: new Date().toISOString().substring(0, 10),
                        note: "Penyetoran manual"
                      });
                      setIsAddingPayment(true);
                    }}
                    className="flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition"
                  >
                    <Plus className="h-3 w-3 shrink-0" />
                    Tambah Manual
                  </button>
                </div>
              </div>

              {/* Master Accounting ledger table strictly formatted */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    
                    <thead className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569] font-black uppercase tracking-wider text-[9px]">
                      <tr>
                        <th className="px-6 py-4">Status Setor</th>
                        <th className="px-6 py-4">KK Kepala Kelompok</th>
                        <th className="px-6 py-4">Iuran Bulan</th>
                        <th className="px-6 py-4">Nominal</th>
                        <th className="px-6 py-4">Metode Bayar</th>
                        <th className="px-6 py-4">Tanggal Dicatat</th>
                        <th className="px-6 py-4 text-left">Keterangan Catatan</th>
                        <th className="px-6 py-3 text-center">Tindakan</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 text-slate-600 font-semibold">
                      {flatPayments
                        .filter(p => p.groupHead.toLowerCase().includes(searchQuery.toLowerCase()) || (p.note || "").toLowerCase().includes(searchQuery.toLowerCase()))
                        .map((payment) => (
                          <tr key={payment.uniqueId} className="hover:bg-slate-50/70 transition">
                            
                            <td className="whitespace-nowrap px-6 py-4">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-800 border border-emerald-200">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                LUNAS
                              </span>
                            </td>

                            <td className="px-6 py-4 text-slate-950 font-bold">
                              {payment.groupHead}
                            </td>

                            <td className="px-6 py-4 text-slate-700 whitespace-nowrap">
                              {payment.month}
                            </td>

                            <td className="px-6 py-4 font-mono font-black text-indigo-700">
                              Rp {payment.amount.toLocaleString("id-ID")}
                            </td>

                            <td className="px-6 py-4">
                              <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[9px] font-black text-slate-600">
                                {payment.paymentMethod}
                              </span>
                            </td>

                            <td className="px-6 py-4 text-slate-400 whitespace-nowrap font-medium">
                              {new Date(payment.paidAt).toLocaleDateString("id-ID", {
                                year: "numeric",
                                month: "short",
                                day: "numeric"
                              })}
                            </td>

                            <td className="px-6 py-4 max-w-xs truncate text-[11px] text-slate-500 italic font-medium" title={payment.note}>
                              {payment.note}
                            </td>

                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              <button
                                onClick={() => handleDeleteHistoryEntry(payment.uniqueId)}
                                title="Hapus pencatatan iuran"
                                className="text-rose-600 hover:text-rose-800 hover:bg-rose-50 p-2 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>

                          </tr>
                      ))}

                      {flatPayments.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400 font-bold">
                            Belum ada iuran kas yang dicatat di ledger sistem.
                          </td>
                        </tr>
                      )}
                    </tbody>

                  </table>
                </div>
              </div>

              {/* Informative storage details footer */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-500 leading-relaxed font-semibold">
                <span className="font-extrabold text-slate-700 block mb-1">Catatan Mekanisme Ledger:</span>
                Sistem menggunakan database lokal (Local Storage) untuk menyimpan transaksional iuran offline. Untuk sinkronisasi permanen ke Spreadsheet Pusat, bendahara menyalin berkala data di halaman ini. Saldo dan grafik akan secara otomatis dikalkulasi ulang di browser setiap kali ada data baru.
              </div>

            </div>
          )}

          {/* TAB 4: KONFIRMASI TRANSFER WA (Live Split Simulator) */}
          {activeTab === "konfirmasi" && (
            <div id="tab-content-konfirmasi" className="grid gap-6 md:grid-cols-2 animate-fade-in text-slate-800">
              
              {/* Form panel input */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="font-black text-slate-900 text-sm leading-tight">Konfirmasi Iuran Masuk</h3>
                  <p className="text-xs text-slate-400 mt-1">Dapatkan format pesan laporan transfer otomatis untuk dikirimkan ke bendahara.</p>

                  <form onSubmit={(e) => { e.preventDefault(); handleSendWhatsAppConfirmation(); }} className="mt-5 space-y-4 text-xs">
                    
                    {/* 1. Select head name */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">Pilih Kepala Keluarga (KK):</label>
                      <select
                        value={confirmForm.groupId}
                        onChange={(e) => {
                          const gid = e.target.value;
                          const head = INITIAL_GROUPS.find(g => g.id === gid)?.headName || "";
                          setConfirmForm(prev => ({ ...prev, groupId: gid, senderName: head }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 outline-none focus:border-indigo-500 focus:bg-white text-xs font-bold"
                      >
                        {INITIAL_GROUPS.map(g => (
                          <option key={g.id} value={g.id}>{g.headName} (Kelompok {g.id.replace("G", "")})</option>
                        ))}
                      </select>
                    </div>

                    {/* 2. Choose multiple months with simple click toggles */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">Centang Bulan Yang Dibayar (Akumulatif):</label>
                      <div className="grid grid-cols-3 gap-2 border border-slate-100 bg-[#F8FAFC] rounded-xl p-3.5 max-h-40 overflow-y-auto">
                        {LIST_MONTHS.map(month => {
                          const isChecked = confirmForm.months.includes(month);
                          return (
                            <label key={month} className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-slate-200/50 text-[11px] font-bold">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  if (isChecked) {
                                    if (confirmForm.months.length > 1) {
                                      setConfirmForm(prev => ({
                                        ...prev,
                                        months: prev.months.filter(m => m !== month)
                                      }));
                                    } else {
                                      showToast("Pilih sekurangnya satu bulan!", "info");
                                    }
                                  } else {
                                    setConfirmForm(prev => ({
                                      ...prev,
                                      months: [...prev.months, month]
                                    }));
                                  }
                                }}
                                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              <span>{month.split(" ")[0]}</span>
                            </label>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 font-semibold">Tiap iuran senilai Rp 50.000 / KK per bulan.</p>
                    </div>

                    {/* 3. Sender Transfer Name */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">Nama Pengirim Rekening Transfer:</label>
                      <input
                        type="text"
                        required
                        placeholder="Nama penanggung jawab transfer..."
                        value={confirmForm.senderName}
                        onChange={(e) => setConfirmForm(prev => ({ ...prev, senderName: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 outline-none focus:border-indigo-500 focus:bg-white text-xs font-semibold"
                      />
                    </div>

                    {/* 4. Payment Method radio inputs */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">Metode Setoran & Transfer:</label>
                      <div className="grid grid-cols-2 gap-2">
                        {["BCA", "Gopay", "OVO", "Dana", "QRIS"].map(method => (
                          <label 
                            key={method} 
                            className={`flex items-center gap-2 border rounded-xl p-3 cursor-pointer hover:bg-slate-50 transition text-xs font-bold ${
                              confirmForm.paymentMethod === method 
                                ? "border-amber-400 bg-amber-50/30 text-indigo-900" 
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <input
                              type="radio"
                              name="confPaymentMethod"
                              checked={confirmForm.paymentMethod === method}
                              onChange={() => setConfirmForm(prev => ({ ...prev, paymentMethod: method as any }))}
                              className="text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>{method === "BCA" ? "BCA Transfer" : `E-Wallet (${method})`}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 5. Custom message note */}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Catatan Tambahan (Opsional):</label>
                      <input
                        type="text"
                        placeholder="Contoh: Titip iuran dua bulan..."
                        value={confirmForm.note}
                        onChange={(e) => setConfirmForm(prev => ({ ...prev, note: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 outline-none focus:border-indigo-500 focus:bg-white text-xs font-bold"
                      />
                    </div>

                  </form>
                </div>

                {/* Submit button inside form frame */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <div className="bg-amber-50 rounded-xl border border-amber-200 p-3 mb-4 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-900">Total Iuran ({confirmForm.months.length} Bulan):</span>
                    <span className="text-sm font-black text-amber-950">
                      Rp {(confirmForm.months.length * 50000).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <button
                    onClick={handleSendWhatsAppConfirmation}
                    className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl py-3 text-sm font-black transition-all shadow-md active:scale-98"
                  >
                    <Send className="h-4.5 w-4.5 animate-pulse" />
                    Kirim & Buka WhatsApp Sekarang
                  </button>
                </div>

              </div>

              {/* Dynamic Live Chat bubble simulator */}
              <div className="rounded-3xl border border-slate-200 bg-slate-950 text-white p-6 shadow-lg flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl" />
                
                <div>
                  <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#94A3B8]">Konfirmasi Pratinjau Chat</h4>
                    <span className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-full px-2.5 py-0.5 text-[9px] font-mono">
                      Generated Live
                    </span>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-inner">
                    <div className="flex items-center gap-2 mb-3 pb-3 border-b border-slate-800 text-[11px] text-[#94A3B8] font-bold">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Kepada: Bendahara Nur Hikmatuz Z.</span>
                      <span className="ml-auto font-mono text-[9px]">0858-5242-5692</span>
                    </div>

                    <div className="font-mono text-xs text-slate-100 p-4 rounded-xl bg-slate-950 max-h-80 overflow-y-auto whitespace-pre-line leading-relaxed">
                      {`*KONFIRMASI TRANSFER IURAN BANI MUDAWI* 📢\n
*Nama Kepala KK/Kelompok:* ${INITIAL_GROUPS.find(g => g.id === confirmForm.groupId)?.headName || ""}
*Pengirim:* ${confirmForm.senderName.trim() || INITIAL_GROUPS.find(g => g.id === confirmForm.groupId)?.headName || "Kepala Kelompok"}
*Bulan Iuran:* ${confirmForm.months.join(", ")}
*Jumlah Transfer:* Rp ${(confirmForm.months.length * 50000).toLocaleString("id-ID")}
*Metode Pembayaran:* ${confirmForm.paymentMethod}
*Tanggal Transfer:* ${new Date().toLocaleDateString("id-ID")}
${confirmForm.note ? `*Catatan:* ${confirmForm.note}\n` : ""}
"Saya sudah mentransfer iuran kami tepat waktu demi kelancaran agenda keluarga kita. Mohon diperiksa nggeh Mbak Nur. Matur Nuwun 🙏"`}
                    </div>
                  </div>
                </div>

                <div className="mt-6 space-y-3 pt-4 border-t border-slate-800/80">
                  <p className="text-[11px] text-slate-400 font-semibold leading-relaxed">
                    Sistem akan menyalin dan mengarahkan Anda ke WhatsApp dengan pesan di atas siap kirim. Ini juga akan memperbarui statistik pembukuan Anda secara instan di browser.
                  </p>
                  
                  <button
                    onClick={() => {
                      const selectedGroupObj = INITIAL_GROUPS.find(g => g.id === confirmForm.groupId);
                      const headName = selectedGroupObj?.headName || "";
                      const sender = confirmForm.senderName.trim() || headName;
                      const formattedAmount = (confirmForm.months.length * 50000).toLocaleString("id-ID");
                      const message = `*KONFIRMASI TRANSFER IURAN BANI MUDAWI* 📢\n\n*Nama Kepala KK:* ${headName}\n*Pengirim:* ${sender}\n*Bulan:* ${confirmForm.months.join(", ")}\n*Jumlah:* Rp ${formattedAmount}\n*Metode:* ${confirmForm.paymentMethod}\n*Tanggal:* ${new Date().toLocaleDateString("id-ID")}\n\nMohon diperiksa nggeh Mbak Nur. Matur Nuwun.`;
                      copyToClipboard(message);
                    }}
                    className="w-full text-center py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-extrabold text-[#F8FAFC] border border-slate-700 text-xs transition-colors"
                  >
                    Salin Teks Pesan Konfirmasi
                  </button>
                </div>

              </div>

            </div>
          )}

          {/* TAB 5: NOTIFIKASI PENGINGAT (Scanning & WhatsApp Blast) */}
          {activeTab === "pengingat" && (
            <div id="tab-content-pengingat" className="space-y-6 animate-fade-in text-slate-800">
              
              {/* Select Month and status card */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Pilih Bulan Tagihan Iuran:</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Filter peta kelunasan kelompok keluarga untuk penagihan WA cepat.</p>
                </div>
                
                <select
                  value={selectedReminderMonth}
                  onChange={(e) => setSelectedReminderMonth(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-bold outline-none focus:border-indigo-500 text-xs shadow-xs"
                >
                  {LIST_MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Scanning logic outputs */}
              {(() => {
                const unpaidGroups = INITIAL_GROUPS.filter(g => {
                  const payRec = payments.find(gp => gp.groupId === g.id);
                  return !payRec || !payRec.payments[selectedReminderMonth];
                });
                const paidCount = INITIAL_GROUPS.length - unpaidGroups.length;

                return (
                  <div className="space-y-6">
                    
                    {/* Tiny Dashboard segment */}
                    <div className="grid gap-4 grid-cols-3">
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
                        <span className="text-[10px] font-black text-slate-400 block uppercase">SUDAH BAYAR</span>
                        <span className="font-black text-2xl text-emerald-600 block mt-1">{paidCount} KK</span>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
                        <span className="text-[10px] font-black text-slate-400 block uppercase">BELUM BAYAR</span>
                        <span className="font-black text-2xl text-rose-500 block mt-1">{unpaidGroups.length} KK</span>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
                        <span className="text-[10px] font-black text-slate-400 block uppercase">PENCAPAIAN BULAN INI</span>
                        <span className="font-black text-2xl text-[#4F46E5] block mt-1">
                          {((paidCount / 12) * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>

                    {/* Unpaid Family detailed lists */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-black text-slate-500 tracking-wider uppercase ml-1">
                        Daftar Penunggak Iuran Teridentifikasi ({selectedReminderMonth}):
                      </h4>

                      {unpaidGroups.map(group => {
                        const copyMessage = getReminderTextForGroup(group.id, selectedReminderMonth);
                        return (
                          <div 
                            key={group.id} 
                            className="rounded-3xl border border-rose-100 bg-rose-50/20 p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-5 transition hover:shadow-sm"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
                                <span className="font-black text-sm text-slate-900">{group.headName}</span>
                                <span className="text-[10px] text-[#94A3B8] font-bold uppercase block">KELOMPOK {group.id.replace("G", "")}</span>
                              </div>
                              <p className="text-[11px] text-slate-600 bg-white rounded-xl border border-slate-150 p-3 leading-relaxed italic font-medium">
                                "{copyMessage}"
                              </p>
                            </div>

                            <div className="flex gap-2 shrink-0 justify-end">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(copyMessage)}
                                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all shadow-xs"
                              >
                                <Copy className="h-3.5 w-3.5" />
                                Salin
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendWhatsAppReminder(group.id, selectedReminderMonth)}
                                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2.5 text-xs font-black text-white hover:text-emerald-50 transition-all shadow-md"
                              >
                                <Send className="h-3.5 w-3.5 text-white" />
                                Kirim WA
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {unpaidGroups.length === 0 && (
                        <div className="text-center py-10 bg-emerald-50/30 border border-emerald-100 rounded-3xl">
                          <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                          <p className="text-sm font-black text-emerald-950 mt-3">Lunas Seluruhnya! 🌟</p>
                          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                            Kerukunan luar biasa! Seluruh 12 kelompok keluarga (KK) setoran Bani Mudawi telah melunasi iuran mereka untuk bulan {selectedReminderMonth}.
                          </p>
                        </div>
                      )}

                    </div>

                  </div>
                );
              })()}

            </div>
          )}

          {/* TAB 6: PETA MATRIKS Google Sheet TAB */}
          {activeTab === "tabel" && (
            <div id="tab-content-tabel" className="space-y-6 animate-fade-in text-slate-800">
              
              {/* Highlight Dashboard Header */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-6 rounded-3xl shadow-sm relative overflow-hidden">
                <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-[10px] font-black tracking-wider uppercase border border-white/15">
                      <Sparkles className="h-3 w-3 shrink-0" /> Peta Iuran Berdasarkan Google Sheet 📋
                    </div>
                    <h3 className="text-xl md:text-2xl font-black tracking-tight leading-tight">
                      Visualisasi Matriks Real-Time 12 Kepala Keluarga (KK)
                    </h3>
                    <p className="text-xs text-emerald-50/90 leading-relaxed font-semibold">
                      Tabel iuran ini merepresentasikan laporan penyerapan kas arisan setoran Bani Mudawi. Desain baris kelompok, persentase progress ketaatan, serta realisasi saldo iuran dikonversisasi secara responsif berpatokan persis pada lembaran Google Sheet resmi keluarga.
                    </p>
                  </div>
                  <div className="flex gap-2.5 md:self-center">
                    <button
                      onClick={syncFromGoogleSheet}
                      disabled={isSyncing}
                      className="flex items-center gap-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 font-extrabold px-4.5 py-2.5 text-xs transition-all shadow-md shadow-emerald-950/20 disabled:opacity-75"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? "animate-spin text-emerald-700" : ""}`} />
                      {isSyncing ? "Menyinkronkan..." : "Sinkronisasi Ulang"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Grid Informasi Atas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Setoran Sukses</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-emerald-600">
                      {payments.reduce((acc, gp) => acc + Object.keys(gp.payments).length, 0)}
                    </span>
                    <span className="text-xs text-slate-400 font-bold">dari {INITIAL_GROUPS.length * LIST_MONTHS.length} target iuran</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold mt-1.5 italic">Dana kas terkumpul real-time: Rp {totalPaid.toLocaleString("id-ID")}</p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tingkat Penyerapan (Realisasi)</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-[#4F46E5]">
                      {realisasiPersen.toFixed(2)}%
                    </span>
                    <span className="text-xs text-slate-400 font-bold">Ketercapaian Kas</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold mt-1.5 italic">Total Target: Rp {totalTarget.toLocaleString("id-ID")}</p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-3xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Petunjuk Interaktif Sel</span>
                  <p className="text-xs text-slate-600 font-semibold leading-relaxed mt-1">
                    🟢 <strong className="text-emerald-700 font-bold font-mono">Rp50.000</strong>: Terbayar (Klik untuk hapus/ganti)<br />
                    ⚪ <strong className="text-slate-400 font-bold font-mono">- / Kosong</strong>: Belum Setor (Klik untuk catat iuran cepat)
                  </p>
                </div>
              </div>

              {/* Elegant horizontal scrollable card with complete Spreadsheet Matriks */}
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs">
                
                {/* Table Header Controls */}
                <div className="bg-[#F8FAFC] border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                      <Table className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                      Matriks Sinkronisasi Iuran Mudawi (12 KK • 12 Periode)
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">Keterpautan pencatatan bank, cache lokal browser, dan sinkronisasi CSV secara otomatis.</p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 font-bold">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Terakhir Sync: <span className="font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">{lastSyncTime}</span>
                  </div>
                </div>

                {/* Spreadsheet Table Container */}
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse table-auto min-w-[1100px]">
                    <thead>
                      {/* Sub header Google Sheet 2026/2027 Header Groups */}
                      <tr className="bg-[#F8FAFC]/55 border-b border-slate-150 text-[10px] font-black text-slate-400 tracking-wider text-center">
                        <th className="px-3 py-1.5 border-r border-slate-200/65 bg-[#F8FAFC]"></th>
                        <th className="px-4 py-1.5 border-r border-slate-200/65 bg-[#F8FAFC]"></th>
                        <th className="px-3 py-1.5 border-r border-slate-200/65 bg-[#F8FAFC]"></th>
                        <th colSpan={9} className="px-3 py-1 bg-amber-50/50 text-amber-800 border-r border-slate-250 select-none">PERIODE BULAN 2026</th>
                        <th colSpan={3} className="px-3 py-1 bg-indigo-50/50 text-indigo-800 select-none">PERIODE BULAN 2027</th>
                      </tr>

                      {/* Main Header Labels */}
                      <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[10px] text-slate-600 font-extrabold select-none">
                        <th className="px-3 py-3 text-center border-r border-slate-200 w-12 bg-[#F8FAFC] font-black">NO</th>
                        <th className="px-5 py-3 border-r border-slate-200 min-w-[200px] bg-[#F8FAFC]">NAMA KEPALA KELUARGA / KELOMPOK</th>
                        <th className="px-3 py-3 text-center border-r border-slate-200 w-24 bg-[#F8FAFC] text-slate-800">PROGRESS %</th>
                        {LIST_MONTHS.map((month) => {
                          const parts = month.split(" ");
                          const mName = parts[0];
                          const yShort = "'" + parts[1].substring(2);
                          const cleanShortcut = `${mName.substring(0, 4)} ${yShort}`;
                          return (
                            <th 
                              key={month} 
                              className="px-2 py-3 text-center border-r border-slate-200 font-bold min-w-[100px]"
                            >
                              {cleanShortcut}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-[11px] text-slate-700">
                      
                      {/* Family Row Loops (G1 to G12) */}
                      {INITIAL_GROUPS.map((group, index) => {
                        const payRec = payments.find(gp => gp.groupId === group.id);
                        const paidMonthsCount = LIST_MONTHS.filter(month => payRec && payRec.payments[month]).length;
                        const progressPercent = (paidMonthsCount / LIST_MONTHS.length) * 100;
                        
                        return (
                          <tr 
                            key={group.id} 
                            className="hover:bg-slate-50/80 transition-colors group/row text-center"
                          >
                            {/* Col 1: Number */}
                            <td className="px-3 py-3.5 text-center font-bold text-slate-400 border-r border-slate-100 bg-[#F8FAFC]/40 group-hover/row:bg-slate-50 transition-colors bg-white">
                              {index + 1}
                            </td>

                            {/* Col 2: Group head name */}
                            <td className="px-5 py-3.5 font-extrabold border-r border-slate-200 text-slate-800 group-hover/row:text-indigo-900 cursor-pointer bg-white text-left"
                              onClick={() => {
                                setSelectedGroup(group.id);
                                setActiveTab("kelompok");
                              }}
                              title="Klik untuk kelola detail KK"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold">{group.headName}</span>
                                {group.members.length > 0 && (
                                  <span className="text-[10px] text-slate-400 font-medium hidden group-hover/row:inline font-sans">
                                    ({group.members.length} Anggota)
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Col 3: Progress percentage */}
                            <td className="px-3 py-3.5 text-center border-r border-slate-200 font-black bg-slate-50/50 group-hover/row:bg-slate-50 transition-colors">
                              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                progressPercent === 100 
                                  ? "bg-emerald-100 text-emerald-800" 
                                  : progressPercent >= 25 
                                    ? "bg-indigo-50 text-indigo-800" 
                                    : "bg-amber-50 text-amber-700"
                              }`}>
                                {progressPercent.toFixed(2).replace(".", ",")}%
                              </span>
                            </td>

                            {/* Col 4-15: Months */}
                            {LIST_MONTHS.map((month) => {
                              const record = payRec?.payments[month];
                              const isPaid = !!record;
                              
                              return (
                                <td 
                                  key={month} 
                                  className={`px-1 py-1.5 border-r border-slate-100 text-center select-none cursor-pointer transition-all ${
                                    isPaid 
                                      ? "bg-[#ECFDF5]/30 group-hover/row:bg-emerald-55/40" 
                                      : "hover:bg-indigo-50/30"
                                  }`}
                                  onClick={() => {
                                    if (isPaid) {
                                      // Toggle out or view info
                                      handleTogglePayment(group.id, month);
                                    } else {
                                      // Open manual addition modal
                                      setAddPaymentForm({
                                        groupId: group.id,
                                        month: month,
                                        amount: 50000,
                                        paymentMethod: "BCA",
                                        paidAt: new Date().toISOString().substring(0, 10),
                                        note: "Dicatat melalui tabel interaktif Google Sheet"
                                      });
                                      setIsAddingPayment(true);
                                    }
                                  }}
                                  title={`${group.headName} • Iuran ${month}: ${isPaid ? "Lunas" : "Belum Setor (Klik untuk catat)"}`}
                                >
                                  {isPaid ? (
                                    <div className="inline-flex items-center justify-center gap-1 bg-[#D1FAE5] border border-emerald-300 text-emerald-800 rounded px-1.5 py-0.5 text-[10px] font-black leading-none shadow-3xs hover:scale-105 active:scale-95 transition-all w-full truncate max-w-[85px] mx-auto">
                                      <Check className="h-2.5 w-2.5 stroke-[3px]" />
                                      <span>Rp50.000</span>
                                    </div>
                                  ) : (
                                    <span className="block py-1 text-slate-300 hover:text-indigo-600 font-bold text-[11px] transition-colors tracking-widest text-center">
                                      -
                                    </span>
                                  )}
                                </td>
                              );
                            })}

                          </tr>
                        );
                      })}

                      {/* --- SALDO SUMMARY ROW --- */}
                      <tr className="bg-[#ECFDF5]/60 hover:bg-[#ECFDF5]/80 font-black text-slate-800 border-t border-slate-350 select-none text-center">
                        <td className="px-3 py-3 text-center border-r border-slate-200"></td>
                        <td className="px-5 py-3 text-slate-900 border-r border-slate-200 uppercase text-[10px] tracking-wider leading-none font-extrabold bg-[#ECFDF5]/40 text-left">
                          SALDO / TOTAL
                        </td>
                        <td className="px-3 py-3 text-center border-r border-slate-200 bg-[#ECFDF5]/50 text-emerald-900 font-black text-[11px]">
                          Rp {totalPaid.toLocaleString("id-ID")}
                        </td>
                        {LIST_MONTHS.map((month) => {
                          const monthSum = payments.reduce((acc, gp) => {
                            return acc + (gp.payments[month]?.amount || 0);
                          }, 0);
                          return (
                            <td 
                              key={`saldo-${month}`}
                              className="px-1 py-3 text-center border-r border-slate-200 font-extrabold text-[11px] text-emerald-950"
                            >
                              Rp {monthSum.toLocaleString("id-ID").replace(",00", "")}
                            </td>
                          );
                        })}
                      </tr>

                      {/* --- TARGET SUMMARY ROW --- */}
                      <tr className="bg-[#FFFBEB]/45 hover:bg-[#FFFBEB]/65 font-black text-slate-800 border-t border-slate-150 select-none text-[10px] text-center">
                        <td className="px-3 py-2.5 text-center border-r border-slate-150"></td>
                        <td className="px-5 py-2.5 font-bold text-slate-650 border-r border-slate-150 uppercase tracking-wider text-left">
                          TARGET IURAN
                        </td>
                        <td className="px-3 py-2.5 text-center border-r border-slate-150 bg-[#FFFBEB]/20 text-amber-800 font-bold text-[10.5px]">
                          Rp {totalTarget.toLocaleString("id-ID")}
                        </td>
                        {LIST_MONTHS.map((month) => {
                          const monthTarget = INITIAL_GROUPS.length * 50000;
                          return (
                            <td 
                              key={`target-${month}`}
                              className="px-1 py-2.5 text-center border-r border-slate-150 font-semibold text-slate-655"
                            >
                              Rp {monthTarget.toLocaleString("id-ID")}
                            </td>
                          );
                        })}
                      </tr>

                      {/* --- % REALISASI SUMMARY ROW --- */}
                      <tr className="bg-[#EEF2FF]/55 hover:bg-[#EEF2FF]/70 font-black text-slate-800 border-t border-slate-150 select-none text-[10.5px] text-center">
                        <td className="px-3 py-3 text-center border-r border-slate-150"></td>
                        <td className="px-5 py-3 font-extrabold text-[#312E81] border-r border-slate-150 uppercase tracking-wider text-left">
                          REALISASI %
                        </td>
                        <td className="px-3 py-3 text-center border-r border-slate-150 bg-[#EEF2FF]/30 text-[#4F46E5] font-black text-[11px]">
                          {realisasiPersen.toFixed(2).replace(".", ",")}%
                        </td>
                        {LIST_MONTHS.map((month) => {
                          const monthSum = payments.reduce((acc, gp) => {
                            return acc + (gp.payments[month]?.amount || 0);
                          }, 0);
                          const monthTarget = INITIAL_GROUPS.length * 50000;
                          const pct = monthTarget > 0 ? (monthSum / monthTarget) * 100 : 0;
                          return (
                            <td 
                              key={`realisasi-${month}`}
                              className={`px-1 py-3 text-center border-r border-slate-150 font-black text-[10.5px] ${
                                pct === 100 
                                  ? "text-emerald-700" 
                                  : pct > 0 
                                    ? "text-[#4F46E5]" 
                                    : "text-rose-500"
                              }`}
                            >
                              {pct.toFixed(2).replace(".", ",")}%
                            </td>
                          );
                        })}
                      </tr>

                    </tbody>
                  </table>
                </div>

                {/* Spreadsheet Footer legend & information */}
                <div className="bg-[#F8FAFC] border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-slate-400 text-[10.5px] font-semibold gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="block w-3 h-3 rounded bg-[#D1FAE5] border border-emerald-300" />
                      Lunas Rp50K (Terbayar)
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="block w-3 h-3 rounded bg-white border border-slate-200 text-center text-[10px] leading-none">-</span>
                      Belum Setor / Kosong
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 bg-amber-50 border border-amber-100 text-amber-800 font-extrabold px-3 py-1.5 rounded-lg select-none">
                    💡 Tips: Klik sel kosong atau sel lunas di atas untuk merubah pencatatan arisan secara langsung!
                  </div>
                </div>

              </div>
              
            </div>
          )}

        </div>
        
        {/* Dynamic footer element with Bani Mudawi credentials */}
        <footer className="h-10 border-t border-slate-200 bg-white px-6 flex items-center justify-between shrink-0 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
          <span>Arisan Bani Mudawi © 2026</span>
          <span className="hidden sm:inline">Pencatatan Mandiri Offline-First & WhatsApp Sync</span>
        </footer>

      </main>

      {/* INLINE MODAL DIALOG: ADD PAYMENT MANUAL */}
      {isAddingPayment && (
        <div id="add-payment-overlay-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl relative border border-slate-100 text-xs text-slate-800 animate-zoom-in">
            
            <div className="border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-extrabold text-slate-900 text-sm leading-tight">Input Setoran Arisan Manual</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Simpan bukti penagihan lunas offline langsung ke browser Anda.</p>
            </div>

            <form onSubmit={handleAddPaymentSubmit} className="space-y-4 font-semibold text-xs text-slate-700">
              
              {/* KK */}
              <div>
                <label className="block font-bold mb-1">Pilih Kepala Keluarga / Kelompok:</label>
                <select
                  value={addPaymentForm.groupId}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, groupId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 outline-none font-bold"
                >
                  {INITIAL_GROUPS.map(g => (
                    <option key={g.id} value={g.id}>{g.headName} (Kelompok {g.id.replace("G", "")})</option>
                  ))}
                </select>
              </div>

              {/* Month */}
              <div>
                <label className="block font-bold mb-1">Setoran Bulan Ke:</label>
                <select
                  value={addPaymentForm.month}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, month: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 outline-none font-bold"
                >
                  {LIST_MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Amount */}
              <div>
                <label className="block font-bold mb-1">Besar Iuran (Standard Rp 50.000):</label>
                <input
                  type="number"
                  required
                  value={addPaymentForm.amount}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, amount: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 outline-none font-mono font-bold"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block font-bold mb-1">Tanggal Transfer:</label>
                <input
                  type="date"
                  required
                  value={addPaymentForm.paidAt}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, paidAt: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 font-bold outline-none text-xs"
                />
              </div>

              {/* Method */}
              <div>
                <label className="block font-bold mb-1">Saluran Pembayaran:</label>
                <select
                  value={addPaymentForm.paymentMethod}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, paymentMethod: e.target.value as any }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 outline-none font-bold"
                >
                  <option value="BCA">BCA Transfer</option>
                  <option value="Gopay">Gopay E-Wallet</option>
                  <option value="OVO">OVO E-Wallet</option>
                  <option value="Dana">Dana E-Wallet</option>
                  <option value="QRIS">QRIS Scan</option>
                  <option value="Manual">Manual / Cash</option>
                </select>
              </div>

              {/* Keterangan */}
              <div>
                <label className="block font-bold mb-1">Keterangan Catatan:</label>
                <input
                  type="text"
                  placeholder="Keterangan tambahan..."
                  value={addPaymentForm.note}
                  onChange={(e) => setAddPaymentForm(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 outline-none"
                />
              </div>

              {/* Controls */}
              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddingPayment(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 hover:bg-slate-50 font-bold transition-all text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 text-white px-4 py-2 font-black hover:bg-indigo-700 transition"
                >
                  Simpan Setoran
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
