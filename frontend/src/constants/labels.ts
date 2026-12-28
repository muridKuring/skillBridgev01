/* Kamus label & pesan error terpusat dalam Bahasa Indonesia untuk seluruh UI SkillBridge. */

export const PROFICIENCY_LEVEL_LABELS = {
    beginner: 'Pemula',
    intermediate: 'Menengah',
    advanced: 'Mahir',
} as const;

export const INTEREST_LEVEL_LABELS = {
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
} as const;

export const CONFIDENCE_LEVEL_LABELS = {
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
} as const;

export const ASSET_TYPE_LABELS = {
    portfolio_html: 'Halaman Portofolio',
    proposal_pdf: 'Dokumen Proposal PDF',
    pitch_draft: 'Draf Email Penawaran',
} as const;

export const WORKFLOW_ITEM_STATUS_LABELS = {
    draft: 'Draf',
    pending_approval: 'Menunggu Persetujuan',
    approved: 'Disetujui',
    revision_requested: 'Perlu Revisi',
    rejected: 'Ditolak',
    finalized: 'Difinalisasi',
    published: 'Dipublikasikan',
} as const;

export const APPROVAL_ACTION_LABELS = {
    finalize_version: 'Finalisasi Versi',
    export_asset_file: 'Ekspor Berkas Aset',
    publish_portfolio: 'Publikasi Portofolio',
    send_pitch_email: 'Kirim Email Penawaran',
} as const;

export const APPROVAL_STAGE_LABELS = {
    awaiting_decision: 'Menunggu Keputusan',
    ready_to_execute: 'Siap Dieksekusi',
    history: 'Riwayat & Selesai',
} as const;

export const EXTERNAL_ACTION_TYPE_LABELS = {
    export_file: 'Ekspor Berkas',
    publish_portfolio: 'Publikasi Portofolio',
    send_email: 'Pengiriman Email',
} as const;

export const APPROVAL_DECISION_LABELS = {
    pending: 'Menunggu Keputusan',
    approved: 'Disetujui',
    revision_requested: 'Perlu Revisi',
    rejected: 'Ditolak',
} as const;

export const EXECUTION_STATUS_LABELS = {
    pending: 'Sedang Diproses',
    success: 'Berhasil',
    failed: 'Gagal',
} as const;

export const TARGET_ENTITY_TYPE_LABELS = {
    business_plan: 'Rencana Bisnis',
    business_asset: 'Aset Bisnis',
} as const;

export const WORKFLOW_STAGE_LABELS = {
    skill_profile: 'Profil Skill',
    skill_analysis: 'Analisis Skill',
    opportunity_selection: 'Pemilihan Peluang',
    business_planning: 'Rencana Bisnis',
    asset_generation: 'Pembuatan Aset',
    asset_revision: 'Revisi Aset',
    external_execution: 'Aksi Eksternal',
    completed: 'Selesai',
} as const;

export const API_ERROR_MESSAGES: Record<string, string> = {
    NETWORK_ERROR:
        'Tidak dapat terhubung ke server SkillBridge. Pastikan server backend sedang menyala.',
    UNAUTHORIZED: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
    FORBIDDEN: 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
    NOT_FOUND: 'Data yang diminta tidak ditemukan.',
    VALIDATION_ERROR: 'Periksa kembali data yang Anda masukkan.',
    INTERNAL_SERVER_ERROR:
        'Terjadi gangguan di server. Silakan coba beberapa saat lagi.',

    PROFILE_REQUIRED:
        'Lengkapi Profil Skill terlebih dahulu sebelum melanjutkan.',
    PROFILE_INCOMPLETE:
        'Profil Skill belum lengkap. Pastikan tujuan utama, waktu luang, dan minimal 1 keahlian sudah diisi lalu disimpan.',
    PROFILE_FETCH_ERROR: 'Gagal memuat Profil Skill Anda.',
    PROFILE_SAVE_ERROR: 'Gagal menyimpan Profil Skill Anda.',
    SKILLS_FETCH_ERROR: 'Gagal memuat daftar keahlian.',
    SKILL_CREATE_ERROR: 'Gagal menambahkan keahlian baru.',
    SKILL_UPDATE_ERROR: 'Gagal memperbarui keahlian.',
    SKILL_DELETE_ERROR: 'Gagal menghapus keahlian.',
    SKILL_NOT_FOUND: 'Keahlian tidak ditemukan.',

    OPPORTUNITY_FETCH_ERROR: 'Gagal memuat daftar peluang.',
    OPPORTUNITY_NOT_FOUND: 'Peluang tidak ditemukan.',
    OPPORTUNITY_SELECT_ERROR: 'Gagal menyimpan pilihan peluang.',
    OPPORTUNITY_NOT_SELECTED:
        'Pilih satu peluang terlebih dahulu sebelum menyusun rencana bisnis.',
    BUSINESS_PLAN_FETCH_ERROR: 'Gagal memuat rencana bisnis.',
    BUSINESS_PLAN_REQUIRED:
        'Susun rencana bisnis terlebih dahulu sebelum membuat aset.',

    DASHBOARD_FETCH_ERROR: 'Gagal memuat ringkasan Beranda.',
    SAVED_PROJECTS_FETCH_ERROR: 'Gagal memuat daftar Proyek Tersimpan.',

    APPROVAL_NOT_APPROVED:
        'Tindakan ini belum disetujui di halaman Persetujuan.',
    ACTION_IN_PROGRESS:
        'Tindakan ini sedang diproses. Mohon tunggu sebentar.',
    DUPLICATE_EXTERNAL_ACTION:
        'Persetujuan ini sudah pernah dieksekusi sebelumnya.',
    DAILY_EMAIL_LIMIT_EXCEEDED:
        'Batas pengiriman email harian sudah tercapai. Coba lagi setelah 00:00 UTC.',
    RECIPIENT_EMAIL_REQUIRED: 'Alamat email penerima wajib diisi.',
    EMAIL_CONTENT_REQUIRED: 'Subjek dan isi email penawaran tidak boleh kosong.',
    MISSING_APPROVED_RECIPIENT:
        'Alamat penerima belum tersimpan pada pengajuan persetujuan.',
    RECIPIENT_MISMATCH_WITH_APPROVAL:
        'Alamat penerima berbeda dari yang telah disetujui.',
    BREVO_NETWORK_ERROR: 'Gagal menghubungi layanan pengiriman email.',
    BREVO_API_ERROR: 'Layanan pengiriman email menolak permintaan ini.',
    UNSUPPORTED_EXPORT_ASSET_TYPE: 'Jenis aset ini tidak mendukung ekspor berkas.',
    UNSUPPORTED_PUBLISH_ASSET_TYPE:
        'Hanya aset halaman portofolio yang dapat dipublikasikan.',
    UNSUPPORTED_EMAIL_ASSET_TYPE:
        'Hanya draf email penawaran yang dapat dikirim melalui email.',
    PUBLIC_PORTFOLIO_FETCH_ERROR: 'Gagal memuat halaman portofolio publik.',
    PUBLISHED_PORTFOLIO_NOT_FOUND:
        'Halaman portofolio tidak ditemukan atau belum dipublikasikan.',
    DEMO_CONFIG_MISSING:
        'Konfigurasi akun demo belum diisi pada file environment (.env).',
    DEMO_EMAIL_NOT_CONFIGURED:
        'Alamat email uji untuk akun demo belum dikonfigurasi di server.',
    BUSINESS_PLAN_NOT_FOUND:
        'Rencana bisnis tidak ditemukan atau bukan milik akun Anda.',
    ITEM_LOCKED:
        'Item ini sudah dikunci dan tidak dapat diubah langsung. Buat versi revisi baru untuk melakukan perubahan.',
    PLAN_LIST_ERROR: 'Gagal memuat daftar rencana bisnis.',
    PLAN_FETCH_ERROR: 'Gagal mengambil detail rencana bisnis.',
    PLAN_CHILDREN_FETCH_ERROR:
        'Gagal mengambil daftar checklist atau paket layanan.',
    PLAN_UPDATE_ERROR: 'Gagal menyimpan perubahan rencana bisnis.',
    CHECKLIST_UPDATE_ERROR: 'Gagal memperbarui daftar checklist.',
    PACKAGES_UPDATE_ERROR: 'Gagal memperbarui paket layanan.',
    CHECKLIST_ITEM_NOT_FOUND:
        'Item checklist tidak ditemukan pada rencana bisnis ini.',
    CHECKLIST_ITEM_UPDATE_ERROR: 'Gagal memperbarui status checklist.',
    PLAN_VERSIONS_FETCH_ERROR: 'Gagal memuat riwayat versi rencana bisnis.',
    PLAN_VERSIONS_CHILDREN_ERROR:
        'Gagal memuat detail pada riwayat versi rencana bisnis.',
    PLAN_VERSION_CHECK_ERROR: 'Gagal memeriksa nomor versi rencana bisnis.',
    PLAN_DEACTIVATE_VERSION_ERROR:
        'Gagal memperbarui status versi aktif sebelumnya.',
    PLAN_REVISION_CREATE_ERROR: 'Gagal membuat versi revisi baru.',
    PLAN_REVISION_CHECKLIST_ERROR:
        'Gagal menyalin checklist ke versi revisi baru.',
    PLAN_REVISION_PACKAGES_ERROR:
        'Gagal menyalin paket layanan ke versi revisi baru.',
    ASSET_LIST_ERROR: 'Gagal memuat daftar aset bisnis.',
    ASSET_FETCH_ERROR: 'Gagal mengambil detail aset bisnis.',
    BUSINESS_ASSET_NOT_FOUND:
        'Aset bisnis tidak ditemukan atau bukan milik akun Anda.',
    ASSET_UPDATE_ERROR: 'Gagal menyimpan perubahan aset bisnis.',
    ASSET_VERSIONS_FETCH_ERROR: 'Gagal memuat riwayat versi aset bisnis.',
    ASSET_VERSION_CHECK_ERROR: 'Gagal memeriksa nomor versi aset bisnis.',
    ASSET_DEACTIVATE_VERSION_ERROR:
        'Gagal memperbarui status versi aktif aset sebelumnya.',
    ASSET_REVISION_CREATE_ERROR: 'Gagal membuat versi revisi aset baru.',
    ASSET_EXPORT_LOOKUP_ERROR: 'Gagal memeriksa riwayat ekspor berkas aset.',
    ASSET_VERSION_OUTDATED:
        'Versi aset bisnis ini sudah usang karena ada versi terbaru. Gunakan versi aktif terbaru untuk melanjutkan.',
    ASSET_REVISION_REQUESTED:
        'Aset ini sedang menunggu revisi. Selesaikan revisi dan ajukan persetujuan ulang sebelum menjalankan aksi eksternal.',
    ASSET_REVISION_STATUS_INVALID:
        'Revisi dengan AI hanya dapat dijalankan untuk aset berstatus Perlu Revisi, Disetujui, Difinalisasi, atau Dipublikasikan.',
    ASSET_CONTENT_EMPTY:
        'Isi aset sumber masih kosong sehingga belum dapat direvisi oleh AI.',
    ASSET_REVISION_VERIFY_ERROR:
        'Gagal memverifikasi versi baru aset hasil revisi. Muat ulang halaman untuk memastikan hasilnya.',
    ASSET_REVISION_NOT_SAVED:
        'AI selesai memproses tetapi belum menyimpan versi revisi baru. Coba lagi dengan catatan revisi yang lebih jelas.',
    TARGET_REVISION_STATUS_ERROR:
        'Gagal memperbarui status aset menjadi Perlu Revisi.',
    RESOURCE_BUSY:
        'Proses pada aset bisnis sedang berjalan. Tunggu hingga selesai sebelum menjalankan proses berikutnya.',
    RATE_LIMIT_EXCEEDED:
        'Terlalu banyak permintaan. Tunggu beberapa saat sebelum mencoba lagi.',
    EXPORTED_FILE_NOT_FOUND:
        'Berkas ekspor untuk aset ini belum tersedia. Ajukan dan setujui ekspor terlebih dahulu di Pusat Persetujuan.',
    STORAGE_PATH_REQUIRED: 'Lokasi berkas di penyimpanan belum tersedia.',
    SIGNED_URL_ERROR:
        'Gagal membuat tautan unduhan sementara. Silakan coba lagi.',

    INVALID_TARGET_ENTITY_TYPE: 'Jenis item yang diajukan tidak dikenali.',
    INVALID_ACTION_TYPE: 'Jenis tindakan persetujuan tidak valid.',
    INVALID_ACTION_TARGET: 'Tindakan ini tidak berlaku untuk jenis item tersebut.',
    INVALID_ASSET_TYPE_FOR_ACTION:
        'Tindakan ini tidak didukung oleh jenis aset yang dipilih.',
    ALREADY_FINALIZED:
        'Versi ini sudah final dan tidak perlu difinalisasi ulang.',
    ALREADY_PENDING_APPROVAL:
        'Sudah ada pengajuan yang masih menunggu tinjauan untuk item dan tindakan ini.',
    TARGET_STATUS_UPDATE_ERROR:
        'Gagal memperbarui status item menuju Menunggu Persetujuan.',
    APPROVAL_CREATE_ERROR: 'Gagal mengirim pengajuan persetujuan.',
    APPROVAL_LIST_ERROR: 'Gagal memuat daftar pengajuan persetujuan.',
    APPROVAL_FETCH_ERROR: 'Gagal mengambil detail pengajuan persetujuan.',
    APPROVAL_NOT_FOUND:
        'Pengajuan persetujuan tidak ditemukan atau bukan milik akun Anda.',
    APPROVAL_ALREADY_DECIDED: 'Pengajuan persetujuan ini sudah diputuskan sebelumnya.',
    APPROVAL_ID_REQUIRED: 'ID pengajuan persetujuan wajib disertakan.',
    APPROVAL_GUARD_DB_ERROR:
        'Gagal memverifikasi izin eksekusi pengajuan persetujuan.',
    ACTION_TYPE_MISMATCH:
        'Jenis tindakan eksekusi tidak sesuai dengan pengajuan yang disetujui.',
    CONTENT_HASH_MISMATCH:
        'Isi draf berubah sejak diajukan. Ajukan ulang agar sesuai dengan isi terbaru.',
    APPROVAL_DECIDE_ERROR: 'Gagal menyimpan keputusan persetujuan.',
    TARGET_APPROVE_STATUS_ERROR:
        'Gagal memperbarui status item setelah disetujui.',
    TARGET_REJECT_STATUS_ERROR:
        'Gagal memperbarui status item setelah ditolak.',

    EXTERNAL_ACTION_CHECK_ERROR:
        'Gagal memeriksa riwayat eksekusi aksi sebelumnya.',
    EXTERNAL_ACTION_RETRY_INIT_ERROR:
        'Gagal menyiapkan percobaan ulang aksi eksternal.',
    EXTERNAL_ACTION_INSERT_ERROR:
        'Gagal mencatat proses awal aksi eksternal.',
    EXTERNAL_ACTION_FINALIZE_ERROR:
        'Gagal menyimpan status akhir aksi eksternal.',
    EXTERNAL_ACTIONS_LIST_ERROR:
        'Gagal memuat riwayat eksekusi aksi eksternal.',
    EMAIL_QUOTA_CHECK_ERROR:
        'Gagal memeriksa kuota pengiriman email harian Anda.',
    ASSET_FILE_URL_UPDATE_ERROR:
        'Gagal memperbarui lokasi berkas hasil ekspor pada aset.',
    PORTFOLIO_STATUS_UPDATE_ERROR:
        'Gagal memperbarui status publikasi portofolio.',
    PITCH_ASSET_STATUS_UPDATE_ERROR:
        'Gagal memperbarui status aset setelah email penawaran terkirim.',
};

export function formatLabel(
    map: Record<string, string>,
    value: string | null | undefined,
    fallback = '-',
): string {
    if (!value) return fallback;
    return map[value] ?? value;
}

export function getApiErrorMessage(
    code?: string | null,
    backendMessage?: string | null,
): string {
    // Pertahankan pesan dinamis backend agar hitung mundur detik Retry-After tetap tampil
    if (code === 'RATE_LIMIT_EXCEEDED' && backendMessage?.trim()) {
        return backendMessage;
    }
    if (code && API_ERROR_MESSAGES[code]) {
        return API_ERROR_MESSAGES[code];
    }
    if (backendMessage && backendMessage.trim().length > 0) {
        return backendMessage;
    }
    return API_ERROR_MESSAGES.INTERNAL_SERVER_ERROR;
}

export function getSupabaseAuthErrorMessage(error: unknown): string {
    const raw =
        error instanceof Error
            ? error.message
            : typeof error === 'string'
                ? error
                : '';
    const lower = raw.toLowerCase();

    if (lower.includes('invalid login credentials')) {
        return 'Email atau kata sandi tidak sesuai.';
    }
    if (lower.includes('email not confirmed')) {
        return 'Email Anda belum diverifikasi. Silakan cek kotak masuk email Anda terlebih dahulu.';
    }
    if (
        lower.includes('user already registered') ||
        lower.includes('already been registered')
    ) {
        return 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.';
    }
    if (lower.includes('password should be at least')) {
        return 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
        return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    }
    if (lower.includes('unable to validate email')) {
        return 'Format email tidak valid.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network')) {
        return API_ERROR_MESSAGES.NETWORK_ERROR;
    }
    if (raw.trim().length > 0) {
        return raw;
    }
    return 'Terjadi kesalahan saat memproses autentikasi.';
}

export const STEP_STATUS_LABELS = {
    completed: 'Selesai',
    failed: 'Gagal',
    running: 'Sedang Berjalan',
    waiting: 'Menunggu Persetujuan',
    pending: 'Menunggu',
} as const;

export const ACTIVITY_LOG_STATUS_LABELS: Record<string, string> = {
    pending: 'Menunggu',
    running: 'Sedang Berjalan',
    in_progress: 'Sedang Berjalan',
    retry: 'Mencoba Ulang',
    retrying: 'Mencoba Ulang',
    started: 'Dimulai',
    processing: 'Sedang Diproses',
    waiting: 'Menunggu',
    waiting_approval: 'Menunggu Persetujuan',
    pending_approval: 'Menunggu Persetujuan',
    success: 'Berhasil',
    succeeded: 'Berhasil',
    completed: 'Selesai',
    done: 'Selesai',
    approved: 'Disetujui',
    executed: 'Selesai',
    failed: 'Gagal',
    error: 'Gagal',
    rejected: 'Ditolak',
};

export const APPROVAL_LEVEL_LABELS: Record<string, string> = {
    '1': 'Tingkat 1',
    '2': 'Tingkat 2',
    '3': 'Tingkat 3',
};

export function formatActivityLogStatus(status: string | null | undefined): string {
    if (!status) return 'Menunggu';
    const key = status.trim().toLowerCase();
    return ACTIVITY_LOG_STATUS_LABELS[key] ?? status;
}

export function formatApprovalLevel(level: number | string | null | undefined): string | null {
    if (level === null || level === undefined || level === '') return null;
    const key = String(level).trim();
    return APPROVAL_LEVEL_LABELS[key] ?? `Tingkat ${key}`;
}

export const TOOL_CHIP_STATUS_LABELS = {
    idle: 'Siap',
    running: 'Menghitung...',
    success: 'Sukses',
    error: 'Gagal',
} as const;

export const PLAN_LOCK_REASON_MESSAGES: Record<string, string> = {
    pending_approval:
        'Rencana ini sedang menunggu keputusan di Pusat Persetujuan, sehingga isi dikunci sementara agar sesuai dengan pengajuan.',
    approved:
        'Rencana ini sudah disetujui dan menunggu finalisasi di Pusat Persetujuan. Buat versi revisi baru bila ingin mengubah isinya.',
    finalized:
        'Rencana ini sudah difinalisasi dan tidak dapat diubah langsung. Buat versi revisi baru untuk melakukan penyesuaian.',
    published:
        'Rencana ini sudah dipublikasikan dan dikunci. Buat versi revisi baru untuk menyiapkan pembaruan.',
};

export const ASSET_LOCK_REASON_MESSAGES: Record<string, string> = {
    pending_approval:
        'Aset ini sedang menunggu keputusan di Pusat Persetujuan, sehingga isi dikunci sementara agar sesuai dengan pengajuan.',
    approved:
        'Aset ini sudah disetujui dan siap dieksekusi di Pusat Persetujuan. Gunakan Revisi dengan AI atau Salin Draf Manual bila ingin mengubah isi.',
    finalized:
        'Aset ini sudah difinalisasi dan dikunci. Gunakan Revisi dengan AI atau Salin Draf Manual untuk melakukan penyesuaian.',
    published:
        'Portofolio ini sudah dipublikasikan dan tetap aktif selama revisi. Gunakan Revisi dengan AI atau Salin Draf Manual untuk menyiapkan pembaruan.',
};

export const TOOL_LABELS: Record<string, string> = {
    get_user_skills: 'Ambil Profil Keahlian',
    save_skill_analysis: 'Simpan Analisis Keahlian',
    search_market_data: 'Riset Pasar',
    calculate_service_pricing: 'Hitung Harga Layanan',
    save_business_plan: 'Simpan Rencana Bisnis',
    generate_business_asset: 'Buat Draf Aset',
    save_business_asset: 'Simpan Aset Bisnis',
    finalize_version: 'Finalisasi Versi',
    export_asset_file: 'Ekspor Berkas Aset',
    publish_portfolio: 'Publikasi Portofolio',
    send_pitch_email: 'Kirim Email Penawaran',
    export_file: 'Ekspor Berkas',
    send_email: 'Kirim Email',
    unknown_tool: 'Alat Tidak Dikenali',
};

export function formatToolName(toolName: string | null | undefined): string {
    if (!toolName) return '-';
    const key = toolName.trim().toLowerCase();
    if(TOOL_LABELS[key]) return TOOL_LABELS[key];

    const reasoningMatch = /^llm_reasoning_turn_(\d+)$/.exec(key);
    if (reasoningMatch) {
        return `Penalaran AI (Putaran ${reasoningMatch[1]})`;
    }

    return toolName;
}
