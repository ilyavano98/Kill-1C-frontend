import React, { memo } from 'react';
import { Card } from 'react-bootstrap';
import { Line, Bar, Doughnut, Scatter } from 'react-chartjs-2';

const ChartCard = ({ title, data, type = 'bar', height = 220, yAxisLabel = '', options = {} }) => {
    if (!data) {
        return (
            <Card className="p-3 h-100">
                <h6 className="mb-2">{title}</h6>
                <p className="text-muted">Нет данных</p>
            </Card>
        );
    }

    // Базовые опции с отключённой анимацией и русской подписью оси Y
    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: false, // <-- отключаем анимацию для производительности
        plugins: { legend: { display: false } },
        scales: type !== 'doughnut' ? {
            y: {
                beginAtZero: true,
                title: {
                    display: !!yAxisLabel,
                    text: yAxisLabel,
                    color: 'var(--text-muted, #6c757d)',
                },
            },
        } : undefined,
        ...options,
    };

    const renderChart = () => {
        switch (type) {
            case 'line':
                return <Line data={data} options={defaultOptions} />;
            case 'doughnut':
                return (
                    <Doughnut
                        data={data}
                        options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            animation: false, // <-- и здесь
                            plugins: { legend: { position: 'bottom' } },
                            ...options,
                        }}
                    />
                );
            case 'scatter':
                return <Scatter data={data} options={defaultOptions} />;
            default:
                return <Bar data={data} options={defaultOptions} />;
        }
    };

    return (
        <Card className="p-3 h-100">
            <h6 className="mb-2">{title}</h6>
            <div style={{ height: `${height}px` }}>{renderChart()}</div>
        </Card>
    );
};

// Обёртываем в memo, чтобы предотвратить перерисовку при неизменных пропсах
export default memo(ChartCard);