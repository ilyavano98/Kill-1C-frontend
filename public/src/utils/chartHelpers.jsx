/**
 * Утилиты для подготовки данных для графиков Chart.js.
 * Каждая функция принимает массив объектов и возвращает структуру данных для Chart.js.
 */
export const prepareBarChart = (data, label, color = '#3b82f6', xKey = 'name', yKey = 'utilizationPercent') => {
    if (!data || data.length === 0) return null;
    const labels = data.map((item) => item[xKey] || 'Без названия');
    const values = data.map((item) => item[yKey] || 0);
    return {
        labels,
        datasets: [{ label, data: values, backgroundColor: color, borderColor: color, borderWidth: 1 }],
    };
};

export const prepareLineChart = (data, xKey = 'date', yKey = 'expectedOccupiedMinutes') => {
    if (!data || data.length === 0) return null;
    const labels = data.map((item) =>
        new Date(item[xKey]).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
    );
    const values = data.map((item) => item[yKey] || 0);
    return {
        labels,
        datasets: [
            {
                label: yKey,
                data: values,
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139,92,246,0.1)',
                fill: true,
                tension: 0.4,
            },
        ],
    };
};

export const prepareDoughnut = (data, labelKey = 'name', valueKey = 'revenue') => {
    if (!data || data.length === 0) return null;
    const labels = data.map((item) => item[labelKey] || 'Без названия');
    const values = data.map((item) => item[valueKey] || 0);
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];
    return {
        labels,
        datasets: [{ data: values, backgroundColor: colors.slice(0, values.length), borderWidth: 1 }],
    };
};

export const prepareScatterData = (data, xKey, yKey, label = 'Данные') => {
    if (!data || data.length === 0) return null;
    return {
        datasets: [
            {
                label,
                data: data.map((item) => ({ x: item[xKey] || 0, y: item[yKey] || 0 })),
                backgroundColor: 'rgba(59,130,246,0.6)',
            },
        ],
    };
};