/**
 * CSV Dağıtım Şekli Optimizer
 * Her öğretmenin haftalık yüküne göre dağıtım şekillerini optimize eder
 * Günlük max 7 saat limitine uygun hale getirir
 */

const fs = require('fs');

// CSV dosyasını oku
const csvPath = process.argv[2] || 'dagitimsekli1_v2_guncel.csv';
const content = fs.readFileSync(csvPath, 'utf-8');
const lines = content.split('\n').map(l => l.trim().replace(/\r/g, ''));

const header = lines[0];
const dataLines = lines.slice(1).filter(l => l.length > 0);

// Öğretmen bazlı toplam saat hesapla
const teacherHours = new Map();
const teacherRows = new Map(); // Her öğretmenin satırları

dataLines.forEach((line, idx) => {
    const parts = line.split(';');
    if (parts.length < 7) return;

    const teacher = parts[0];
    const hours = parseInt(parts[5]) || 0;
    const distribution = parts[6];

    teacherHours.set(teacher, (teacherHours.get(teacher) || 0) + hours);

    if (!teacherRows.has(teacher)) teacherRows.set(teacher, []);
    teacherRows.get(teacher).push({ idx, parts, hours, distribution });
});

// Günlük 7 saat limitine göre optimal dağıtım oluştur
function optimizeDistribution(weeklyHours) {
    // 5 güne dağıt, her gün max 7 saat
    // Önce 2'li blokları tercih et, ama günde 7'yi aşmasın

    let remaining = weeklyHours;
    const blocks = [];

    // Strateji: Mümkün olduğunca 2'li bloklar oluştur
    // Ama toplam blok sayısı 5 günü geçmesin (günde tek blok kuralı)

    // Basit yaklaşım: 5 güne eşit dağıt, sonra 2'li bloklara çevir
    const perDay = Math.ceil(weeklyHours / 5);

    if (perDay <= 2) {
        // Hepsi 2'li veya 1'li olabilir
        while (remaining >= 2) {
            blocks.push(2);
            remaining -= 2;
        }
        if (remaining === 1) blocks.push(1);
    } else if (perDay <= 3) {
        // 3+2 veya 2+2+2 kombinasyonu
        const threesNeeded = weeklyHours - 2 * 5; // 10'dan fazlası 3 olmalı
        for (let i = 0; i < Math.max(0, threesNeeded) && remaining >= 3; i++) {
            blocks.push(3);
            remaining -= 3;
        }
        while (remaining >= 2) {
            blocks.push(2);
            remaining -= 2;
        }
        if (remaining === 1) blocks.push(1);
    } else {
        // perDay > 3, bu durumda 3+3+2 veya benzeri
        // Ama günde max 7 olmalı, bu da tek ders için max 3 blok demek
        while (remaining >= 3 && blocks.length < 3) {
            blocks.push(3);
            remaining -= 3;
        }
        while (remaining >= 2) {
            blocks.push(2);
            remaining -= 2;
        }
        if (remaining === 1) blocks.push(1);
    }

    // Blokları sırala: büyükten küçüğe
    blocks.sort((a, b) => b - a);

    return blocks.join('+');
}

// Çıktı oluştur
const outputLines = [header];
let changedCount = 0;

dataLines.forEach((line) => {
    const parts = line.split(';');
    if (parts.length < 7) {
        outputLines.push(line);
        return;
    }

    const teacher = parts[0];
    const hours = parseInt(parts[5]) || 0;
    const oldDistribution = parts[6];

    // Sadece dağıtım şekli olan dersleri optimize et
    if (oldDistribution && oldDistribution.includes('+')) {
        const newDistribution = optimizeDistribution(hours);

        // Toplam saat tutarlılığını kontrol et
        const oldTotal = oldDistribution.split('+').map(n => parseInt(n) || 0).reduce((a, b) => a + b, 0);
        const newTotal = newDistribution.split('+').map(n => parseInt(n) || 0).reduce((a, b) => a + b, 0);

        if (newTotal === hours && newDistribution !== oldDistribution) {
            console.log(`${teacher}: ${parts[3]} (${hours}h) | ${oldDistribution} → ${newDistribution}`);
            parts[6] = newDistribution;
            changedCount++;
        }
    }

    outputLines.push(parts.join(';'));
});

// Sonuçları kaydet
const outputPath = csvPath.replace('.csv', '_optimized.csv');
fs.writeFileSync(outputPath, outputLines.join('\n'), 'utf-8');

console.log(`\n✅ ${changedCount} dağıtım şekli optimize edildi`);
console.log(`📄 Yeni dosya: ${outputPath}`);

// Öğretmen bazlı günlük yük simülasyonu
console.log('\n📊 Öğretmen Haftalık Yük Analizi (en yüksek 10):');
const sortedTeachers = [...teacherHours.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
sortedTeachers.forEach(([teacher, total]) => {
    const maxDaily = Math.ceil(total / 5);
    const status = maxDaily > 7 ? '⚠️' : '✅';
    console.log(`  ${status} ${teacher}: ${total}h/hafta → max ${maxDaily}h/gün`);
});
