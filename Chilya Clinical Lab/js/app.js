// ====== KONFIGURASI DATABASE CLOUD FIREBASE ======
const firebaseConfig = {
  apiKey: "AIzaSyAsS-lZJzV4WvYpx1z0vUq8fX-vLq7w6Y",
  authDomain: "chilyalab.firebaseapp.com",
  databaseURL: "https://chilyalab-default-rtdb.firebaseio.com",
  projectId: "chilyalab",
  storageBucket: "chilyalab.firebasestorage.app",
  messagingSenderId: "1095362547182",
  appId: "1:1095362547182:web:9c97a5b3cf5bcf7a6b29f0"
};

// Import script modul Firebase langsung dari internet
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, push, set, onValue } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

// Inisialisasi koneksi server Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

let tempPatientData = {};
let globalPatientsArray = []; // Wadah penampung data dari cloud

// ========================================================
// 1. ALUR PENDAFTARAN PASIEN (KIRIM DATA KE CLOUD)
// ========================================================
window.validateStep1 = function() {
  const nama = document.getElementById("nama").value.trim();
  const nik = document.getElementById("nik").value.trim();
  const hp = document.getElementById("hp").value.trim();
  const jk = document.getElementById("jk").value;
  const alamat = document.getElementById("alamat").value.trim();

  if (!nama || !nik || !hp || !alamat) {
    alert("Mohon lengkapi seluruh formulir data pasien di Langkah 1!");
    return;
  }

  tempPatientData = { nama, nik, hp, jk, alamat };
  document.getElementById("step-1").classList.add("hidden");
  document.getElementById("step-2").classList.remove("hidden");
}

window.backToStep1 = function() {
  document.getElementById("step-2").classList.add("hidden");
  document.getElementById("step-1").classList.remove("hidden");
}

window.handleLayananChange = function() {
  const layanan = document.getElementById("layanan").value;
  document.getElementById("jalur-dokter").classList.toggle("hidden", layanan !== "dokter");
  document.getElementById("jalur-periksa").classList.toggle("hidden", layanan === "dokter");
}

window.savePendaftaran = function() {
  const layanan = document.getElementById("layanan").value;
  const now = new Date();
  
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const tanggalHariIni = String(now.getDate()).padStart(2, '0');
  const formatTanggal = `${tahun}-${bulan}-${tanggalHariIni}`;
  const formatBulan = `${tahun}-${bulan}`;

  let params = [];
  if (layanan === "periksa") {
    const checkboxes = document.querySelectorAll("#jalur-periksa input[type='checkbox']:checked");
    checkboxes.forEach(cb => params.push(cb.value));
  }

  const kodeAntrian = layanan === "dokter" ? "DOK" : "LAB";
  const acakAngka = Math.floor(100 + Math.random() * 900);
  const nomorAntrian = `${kodeAntrian}-${acakAngka}`;

  const pasienBaru = {
    ...tempPatientData,
    layanan: layanan === "dokter" ? "Konsultasi Dokter" : "Pemeriksaan Lab Mandiri",
    dokter: layanan === "dokter" ? document.getElementById("dokter").value : "-",
    jadwal: layanan === "dokter" ? document.getElementById("jadwal").value : "-",
    parameter: params.length > 0 ? params.join(", ") : "-",
    nomorAntrian: nomorAntrian,
    tanggal: formatTanggal,
    bulan: formatBulan,
    waktuInput: now.toLocaleTimeString('id-ID')
  };

  // PROSES UTAMA: KIRIM DATA KE DATABASE CLOUD (SINKRON)
  const dbRef = ref(db, 'patients');
  const newPatientRef = push(dbRef);
  set(newPatientRef, pasienBaru).then(() => {
    // SessionStorage hanya dipakai 1 detik untuk melempar data ke halaman tiket.html sebelum dicetak
    sessionStorage.setItem("latest_ticket", JSON.stringify(pasienBaru));
    location.href = "tiket.html";
  }).catch((error) => {
    alert("Gagal menyimpan ke server Cloud: " + error.message);
  });
}

// ========================================================
// 2. DASBOR ADMIN (BACA DATA REAL-TIME DARI CLOUD)
// ========================================================
window.initDashboard = function() {
  const dbRef = ref(db, 'patients');
  
  // onValue adalah fungsi pintar Firebase untuk mendeteksi data baru secara otomatis tanpa reload
  onValue(dbRef, (snapshot) => {
    globalPatientsArray = [];
    const data = snapshot.val();
    if (data) {
      Object.keys(data).forEach(key => {
        globalPatientsArray.push(data[key]);
      });
    }
    
    // Perbarui angka-angka statistik di modul atas
    calculateRealtimeStats();
    // Render ulang tabel master data
    renderMasterTable(globalPatientsArray);
    
    // Set filter tanggal hari ini secara default
    const now = new Date();
    const tgl = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const bln = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    if(document.getElementById("filter-date-input")) document.getElementById("filter-date-input").value = tgl;
    if(document.getElementById("filter-month-input")) document.getElementById("filter-month-input").value = bln;
    
    renderRekapHarian();
    renderRekapBulanan();
  });
}

function calculateRealtimeStats() {
  const now = new Date();
  const tglHariIni = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const blnHariIni = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;

  let hariIni = 0, bulanIni = 0, dok = 0, lab = 0;

  globalPatientsArray.forEach(p => {
    if (p.tanggal === tglHariIni) hariIni++;
    if (p.bulan === blnHariIni) bulanIni++;
    if (p.layanan && p.layanan.includes("Dokter")) dok++;
    if (p.layanan && p.layanan.includes("Lab")) lab++;
  });

  if(document.getElementById("stat-hari-ini")) document.getElementById("stat-hari-ini").innerText = hariIni;
  if(document.getElementById("stat-bulan-ini")) document.getElementById("stat-bulan-ini").innerText = bulanIni;
  if(document.getElementById("stat-dok")) document.getElementById("stat-dok").innerText = dok;
  if(document.getElementById("stat-lab")) document.getElementById("stat-lab").innerText = lab;
}

window.switchAdminSection = function(section) {
  document.querySelectorAll(".admin-card").forEach(c => c.classList.add("hidden"));
  document.querySelectorAll(".btn-sidebar").forEach(b => b.classList.remove("active"));
  
  document.getElementById(`sec-${section}`).classList.remove("hidden");
  document.getElementById(`menu-${section}`).classList.add("active");
}

function renderMasterTable(dataArray) {
  const wrapper = document.getElementById("table-pasien-wrapper");
  if (!wrapper) return;
  if (dataArray.length === 0) {
    wrapper.innerHTML = "<p style='color:#64748b;'>Belum ada data pasien masuk di server cloud.</p>";
    return;
  }

  let html = `<table style='width:100%; border-collapse:collapse; margin-top:10px; font-size:0.9rem;'>
    <thead>
      <tr style='background:#1e3a8a; color:white;'>
        <th style='padding:12px; text-align:left;'>Antrian</th>
        <th style='padding:12px; text-align:left;'>Nama</th>
        <th style='padding:12px; text-align:left;'>NIK</th>
        <th style='padding:12px; text-align:left;'>Layanan</th>
        <th style='padding:12px; text-align:left;'>Tanggal</th>
      </tr>
    </thead><tbody>`;

  dataArray.forEach((p, idx) => {
    const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
    html += `<tr style='background:${bg}; border-bottom:1px solid #e2e8f0;'>
      <td style='padding:12px; font-weight:700; color:#1e3a8a;'>${p.nomorAntrian}</td>
      <td style='padding:12px; font-weight:600;'>${p.nama}</td>
      <td style='padding:12px;'>${p.nik}</td>
      <td style='padding:12px;'><span style='font-size:0.8rem; background:#eff6ff; color:#3b82f6; padding:4px 8px; border-radius:12px; font-weight:600;'>${p.layanan}</span></td>
      <td style='padding:12px;'>${p.tanggal}</td>
    </tr>`;
  });
  html += "</tbody></table>";
  wrapper.innerHTML = html;
}

window.searchPasienTable = function() {
  const query = document.getElementById("search-pasien").value.toLowerCase();
  const filtered = globalPatientsArray.filter(p => p.nama.toLowerCase().includes(query) || p.nik.includes(query));
  renderMasterTable(filtered);
}

window.renderRekapHarian = function() {
  const target = document.getElementById("filter-date-input").value;
  const filtered = globalPatientsArray.filter(p => p.tanggal === target);
  renderSubTable("rekap-harian-wrapper", filtered);
}

window.renderRekapBulanan = function() {
  const target = document.getElementById("filter-month-input").value;
  const filtered = globalPatientsArray.filter(p => p.bulan === target);
  renderSubTable("rekap-bulanan-wrapper", filtered);
}

function renderSubTable(elementId, filteredData) {
  const wrapper = document.getElementById(elementId);
  if (!wrapper) return;
  if(filteredData.length === 0) {
    wrapper.innerHTML = "<p style='color:#64748b; margin-top:10px;'>Tidak ada data transaksi pada periode ini.</p>";
    return;
  }
  let html = `<table style='width:100%; border-collapse:collapse; margin-top:15px; font-size:0.85rem;'>
    <thead><tr style='background:#475569; color:white;'><th style='padding:10px; text-align:left;'>No Antrian</th><th style='padding:10px; text-align:left;'>Nama</th><th style='padding:10px; text-align:left;'>Layanan</th><th style='padding:10px; text-align:left;'>Parameter Tes</th></tr></thead><tbody>`;
  filteredData.forEach((p, idx) => {
    html += `<tr style='border-bottom:1px solid #e2e8f0; background:${idx%2===0?'#fff':'#f8fafc'}'>
      <td style='padding:10px; font-weight:700; color:#3b82f6;'>${p.nomorAntrian}</td>
      <td style='padding:10px; font-weight:600;'>${p.nama}</td>
      <td style='padding:10px;'>${p.layanan} <br><small style='color:#64748b;'>${p.dokter}</small></td>
      <td style='padding:10px; color:#334155;'>${p.parameter}</td>
    </tr>`;
  });
  html += "</tbody></table>";
  wrapper.innerHTML = html;
}

// ========================================================
// 3. FITUR EKSPOR EXCEL / CSV
// ========================================================
function generateCSVString(dataArray) {
  let csv = "Nomor Antrian,Nama Pasien,NIK,WhatsApp,Jenis Kelamin,Alamat,Jenis Layanan,Dokter Spesialis,Jadwal Sesi,Parameter Uji Lab,Tanggal Registrasi,Jam Masuk\n";
  dataArray.forEach(p => {
    csv += `"${p.nomorAntrian}","${p.nama}","${p.nik}","${p.hp}","${p.jk}","${p.alamat.replace(/\n/g, ' ')}","${p.layanan}","${p.dokter}","${p.jadwal}","${p.parameter}","${p.tanggal}","${p.waktuInput}"\n`;
  });
  return csv;
}

function downloadCSVFile(csvContent, filename) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

window.csvExportGlobal = function() {
  if (globalPatientsArray.length === 0) return alert("Gagal Ekspor: Database rekap data pasien masih kosong!");
  downloadCSVFile(generateCSVString(globalPatientsArray), "Rekap_Total_Pasien_ChilyaLab.csv");
}

window.exportCSVHarian = function() {
  const targetDate = document.getElementById("filter-date-input").value;
  const filtered = globalPatientsArray.filter(p => p.tanggal === targetDate);
  if (filtered.length === 0) return alert("Tidak ada rekap data pasien pada tanggal yang dipilih!");
  downloadCSVFile(generateCSVString(filtered), `Rekap_Harian_${targetDate}.csv`);
}

window.exportCSVBulanan = function() {
  const targetMonth = document.getElementById("filter-month-input").value;
  const filtered = globalPatientsArray.filter(p => p.bulan === targetMonth);
  if (filtered.length === 0) return alert("Tidak ada rekap data pasien pada bulan yang dipilih!");
  downloadCSVFile(generateCSVString(filtered), `Rekap_Bulanan_${targetMonth}.csv`);
}