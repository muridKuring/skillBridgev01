const TIER_MULTIPLIERS = {
    hemat: 0.85,
    starter: 0.85,
    basic: 0.85,
    standar: 1.0,
    standard: 1.0,
    reguler: 1.0,
    premium: 1.25,
    pro: 1.25,
};

function inferMultiplier(tierName, explicitMultiplier) {
    if (typeof explicitMultiplier === 'number' && explicitMultiplier > 0) {
        return explicitMultiplier;
    }
    const normalized = String(tierName || '').toLowerCase();
    for (const [keyword, mult] of Object.entries(TIER_MULTIPLIERS)) {
        if (normalized.includes(keyword)) {
            return mult;
        }
    }
    return 1.0;
}

function roundCurrency(amount, currency = 'IDR') {
    if (currency.toUpperCase() === 'IDR') {
        // Bulatkan ke kelipatan Rp 10.000 terdekat agar angka penawaran rapi
        return Math.max(25000, Math.round(amount / 10000) * 10000);
    }
    return Math.max(1, Math.round(amount * 100) / 100);
}

/**
* Menghitung rekomendasi harga paket layanan dan simulasi penghasilan bulanan
* berdasarkan ketersediaan jam kerja mingguan dan target pendapatan pengguna.
*/
export function calculatePricingBreakdown({
    weeklyAvailableHours,
    monthlyIncomeTarget = 0,
    packages = [],
    currency = 'IDR',
}) {
    const safeWeeklyHours = Math.min(Math.max(Number(weeklyAvailableHours) || 10, 1), 168);
    const monthlyAvailableHours = safeWeeklyHours * 4;
    const safeTarget = Math.max(Number(monthlyIncomeTarget) || 0, 0);

    // Hitung tarif per jam dasar (minimal Rp 35.000/jam agar realistis untuk pelajar/mahasiswa)
    const minHourly = currency.toUpperCase() === 'IDR' ? 35000 : 5;
    const rawHourlyRate =
        safeTarget > 0 ? safeTarget / monthlyAvailableHours : minHourly;
    const effectiveHourlyRate =
        currency.toUpperCase() === 'IDR'
        ? Math.max(minHourly, Math.ceil(rawHourlyRate / 5000) * 5000)
        : Math.max(minHourly, Math.round(rawHourlyRate * 100) / 100);

    const defaultPackages =
        packages.length > 0
        ? packages
        : [
            { tier_name: 'Paket Hemat', estimated_hours: 4 },
            { tier_name: 'Paket Standar', estimated_hours: 8 },
            { tier_name: 'Paket Premium', estimated_hours: 14 },
        ];

    const calculatedPackages = defaultPackages.map((pkg) => {
        const hours = Math.max(Number(pkg.estimated_hours) || 4, 1);
        const multiplier = inferMultiplier(pkg.tier_name, pkg.complexity_multiplier);
        const priceAmount = roundCurrency(
            hours * effectiveHourlyRate * multiplier,
            currency
        );

        // Simulasi jumlah klien realistis memakai ~60% kapasitas jam bulanan
        const realisticMonthlyCapacity = Math.max(
            1,
            Math.floor((monthlyAvailableHours * 0.6) / hours)
        );
        const simulatedClientsPerMonth = Math.min(realisticMonthlyCapacity, 4);
        const simulatedMonthlyIncome = priceAmount * simulatedClientsPerMonth;

        return {
            tier_name: pkg.tier_name,
            estimated_hours: hours,
            multiplier_applied: multiplier,
            recommended_price: priceAmount,
            currency: currency.toUpperCase(),
            is_estimate: true,
            simulated_clients_per_month: simulatedClientsPerMonth,
            simulated_monthly_income: simulatedMonthlyIncome,
        };
    });

    return {
        weekly_available_hours: safeWeeklyHours,
        monthly_available_hours: monthlyAvailableHours,
        monthly_income_target: safeTarget,
        effective_hourly_rate: effectiveHourlyRate,
        currency: currency.toUpperCase(),
        is_estimate: true,
        packages: calculatedPackages,
    };
}