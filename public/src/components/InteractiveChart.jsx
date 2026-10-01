import React, { useState, useMemo } from 'react';
import { Card, Form, Row, Col } from 'react-bootstrap';
import { Scatter, Line, Bar } from 'react-chartjs-2';

const InteractiveChart = ({ data }) => {
    // Доступные источники данных для выбора
    const dataSources = {
        boxUtilization: { label: 'Загрузка ресурсов', fields: ['appointments', 'occupiedMinutes', 'utilizationPercent'] },
        employeeUtilization: { label: 'Загрузка сотрудников', fields: ['appointments', 'occupiedMinutes', 'utilizationPercent'] },
        revenueByService: { label: 'Выручка по услугам', fields: ['visits', 'revenue', 'sharePercent'] },
        revenueByCarWash: { label: 'Выручка по организациям', fields: ['visits', 'revenue', 'sharePercent'] },
    };

    const [source, setSource] = useState('boxUtilization');
    const [xField, setXField] = useState('appointments');
    const [yField, setYField] = useState('occupiedMinutes');
    const [chartType, setChartType] = useState('scatter');

    const currentSource = dataSources[source];
    const sourceData = data?.[source] || [];

    if (sourceData.length === 0) {
        return (
            <Card className="p-3">
                <p className="text-muted">Нет данных для источника {currentSource?.label}</p>
            </Card>
        );
    }

    // Подготовка данных
    const xValues = sourceData.map(item => item[xField] || 0);
    const yValues = sourceData.map(item => item[yField] || 0);
    const labels = sourceData.map(item => item.name || item.serviceName || 'Без названия');

    const scatterData = {
        datasets: [
            {
                label: `${xField} vs ${yField}`,
                data: sourceData.map(item => ({ x: item[xField] || 0, y: item[yField] || 0 })),
                backgroundColor: 'rgba(59,130,246,0.6)',
            },
        ],
    };

    const lineBarData = {
        labels,
        datasets: [
            {
                label: yField,
                data: yValues,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59,130,246,0.1)',
                fill: chartType === 'line',
                tension: 0.4,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true } },
        scales: { x: { beginAtZero: true }, y: { beginAtZero: true } },
    };

    const renderChart = () => {
        switch (chartType) {
            case 'scatter':
                return <Scatter data={scatterData} options={options} />;
            case 'line':
                return <Line data={lineBarData} options={options} />;
            case 'bar':
                return <Bar data={lineBarData} options={options} />;
            default:
                return <Scatter data={scatterData} options={options} />;
        }
    };

    const availableFields = currentSource.fields.map(f => ({ value: f, label: f }));

    return (
        <Card className="p-3">
            <h5 className="mb-3">📊 Интерактивный конструктор графиков</h5>
            <Row className="mb-3">
                <Col md={3}>
                    <Form.Label>Источник данных</Form.Label>
                    <Form.Select value={source} onChange={(e) => {
                        const newSource = e.target.value;
                        setSource(newSource);
                        // Автоматически выбираем первые поля
                        const fields = dataSources[newSource].fields;
                        setXField(fields[0] || '');
                        setYField(fields[1] || fields[0] || '');
                    }}>
                        {Object.keys(dataSources).map(key => (
                            <option key={key} value={key}>{dataSources[key].label}</option>
                        ))}
                    </Form.Select>
                </Col>
                <Col md={2}>
                    <Form.Label>Тип</Form.Label>
                    <Form.Select value={chartType} onChange={(e) => setChartType(e.target.value)}>
                        <option value="scatter">Точечный</option>
                        <option value="line">Линейный</option>
                        <option value="bar">Столбчатый</option>
                    </Form.Select>
                </Col>
                <Col md={2}>
                    <Form.Label>Ось X</Form.Label>
                    <Form.Select value={xField} onChange={(e) => setXField(e.target.value)}>
                        {availableFields.map(f => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                    </Form.Select>
                </Col>
                <Col md={2}>
                    <Form.Label>Ось Y</Form.Label>
                    <Form.Select value={yField} onChange={(e) => setYField(e.target.value)}>
                        {availableFields.map(f => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                    </Form.Select>
                </Col>
            </Row>
            <div style={{ height: '300px' }}>{renderChart()}</div>
        </Card>
    );
};

export default InteractiveChart;